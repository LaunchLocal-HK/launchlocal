import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import {
  prepareSocialBatch, readPreparedSocialBatch, reviewSocialInput, analyzeSocialBatch, readAnalysisReport,
  reviewSocialAnalysis, insightsFromAnalysis, createAnalyzedSocialProvider, createSharedOpenAIProviders, runCampaign
} from '../dist/features/agents/campaign/index.js';
import { normalizeSocialRecords, importSocialSnapshot, approveSnapshotInput, readPreparedSnapshot,
  saveAnalysisBundle, readAnalysisBundle, reviewAnalysisBundle } from '../scripts/lib/social-analysis-files.mjs';
import { createResultsMemory } from '../scripts/lib/results-memory.mjs';
import { campaignInput, fixtureProvider } from '../examples/xiaohongshu/fixture-provider.mjs';
import { transport } from '../examples/social/raw/fixture-transport.mjs';

const importedAt = '2026-12-29T10:00:00Z', reviewedAt = '2026-12-29T10:01:00Z', completedAt = '2026-12-29T10:02:00Z', decisionAt = '2026-12-29T10:03:00Z';
const now = () => completedAt, review = { reviewer: 'test-reviewer', note: 'Synthetic input reviewed for privacy and relevance.', privacyChecked: true, relevanceChecked: true };
async function sample(platform = 'xiaohongshu') {
  const base = `examples/social/raw/${platform}`;
  const manifest = JSON.parse(await readFile(`${base}/manifest.json`, 'utf8'));
  const records = normalizeSocialRecords(await readFile(`${base}/samples.csv`, 'utf8'), '.csv').records;
  const selected = ['post-1', 'comment-1', 'comment-2'];
  return { manifest, records, selected, inputPath: `${base}/samples.csv` };
}
async function prepared(platform, approved = true) {
  const { manifest, records, selected } = await sample(platform);
  const p = prepareSocialBatch(manifest, records, selected, importedAt);
  return approved ? reviewSocialInput(p, review, reviewedAt) : p;
}
async function report(platform = 'xiaohongshu', accepted = false) {
  const r = await analyzeSocialBatch(await prepared(platform), { reportId: 'report-1', model: 'fixture-model', transport, mode: 'fixture', now });
  return accepted ? reviewSocialAnalysis(r, { revisionId: 'review-1', reviewer: 'test-reviewer', note: 'Synthetic evidence supported.',
    decisions: r.response.observations.map(o => ({ observationId: o.id, decision: 'accepted', note: 'Evidence inspected.' })) }, decisionAt) : r;
}

test('raw JSON/JSONL/CSV use a whitelist; quoted text survives and personal columns are discarded', async () => {
  const { records } = await sample();
  const input = [{ ...records[0], text: '第一行,"引用"\n第二行', nickname: 'not-for-model' }];
  for (const [format, text] of [['.json', JSON.stringify(input)], ['.jsonl', JSON.stringify(input[0]) + '\n']]) {
    const result = normalizeSocialRecords(text, format);
    assert.equal(result.records[0].text, input[0].text); assert.deepEqual(result.ignoredColumns, ['nickname']);
    assert.ok(!JSON.stringify(result.records).includes('not-for-model'));
  }
  const csv = 'sourceId,platform,kind,category,authorRole,text\r\np1,xiaohongshu,post,wooden-comb,merchant,"a,\n""b"""\r\n';
  assert.equal(normalizeSocialRecords(csv, '.csv').records[0].text, 'a,\n"b"');
  assert.throws(() => normalizeSocialRecords(csv.replace('sourceId', 'text'), '.csv'));
  assert.throws(() => normalizeSocialRecords('{},{}', '.jsonl'));
});

test('preparation deduplicates repeated IDs, excludes manual non-selection and assigns stable platform-bound evidence', async () => {
  const { manifest, records, selected } = await sample();
  const p = prepareSocialBatch(manifest, records, selected, importedAt);
  assert.deepEqual(p.stats, { input: 5, duplicates: 1, excluded: 1, empty: 0, included: 3 });
  assert.equal(p.inputReview.status, 'pending');
  assert.deepEqual(prepareSocialBatch(manifest, [...records].reverse(), selected.reverse(), importedAt).evidence, p.evidence);
  assert.ok(!JSON.stringify(p.evidence).includes('demo@example.test'));
  assert.ok(JSON.stringify(p.evidence).includes('[email]'));
  assert.equal(p.evidence[0].evidenceId, `${manifest.batchId}:e0001`);
  const sameText = { ...records[1], sourceId: 'comment-other' };
  const same = prepareSocialBatch(manifest, [...records, sameText], ['comment-1', 'comment-other'], importedAt);
  assert.equal(same.stats.included, 2, 'same text from distinct source records is not silently counted as one person');
});

test('conflicting IDs, platform/category mismatch, invalid dates, unknown selection and excess data are rejected', async () => {
  const { manifest, records, selected } = await sample();
  assert.throws(() => prepareSocialBatch(manifest, [...records, { ...records[0], text: 'different' }], selected, importedAt));
  assert.throws(() => prepareSocialBatch(manifest, [{ ...records[0], platform: 'douyin' }], ['post-1'], importedAt));
  assert.throws(() => prepareSocialBatch(manifest, records, ['other-1'], importedAt));
  assert.throws(() => prepareSocialBatch(manifest, records, ['missing'], importedAt));
  assert.throws(() => prepareSocialBatch(manifest, records, ['post-1', 'post-1'], importedAt));
  assert.throws(() => prepareSocialBatch(manifest, [{ ...records[0], publishedAt: '2026-02-30T10:00:00Z' }], ['post-1'], importedAt));
  assert.throws(() => prepareSocialBatch(manifest, [{ ...records[0], publishedAt: '2027-01-01T00:00:00Z' }], ['post-1'], importedAt));
  assert.throws(() => prepareSocialBatch({ ...manifest, sourceUrl: 'https://example.com?token=secret' }, records, selected, importedAt));
  assert.throws(() => prepareSocialBatch(manifest, Array.from({ length: 501 }, () => records[0]), ['post-1'], importedAt));
  const p = await prepared(); p.evidenceMap[0].evidenceId = 'wrong'; assert.throws(() => readPreparedSocialBatch(p));
});

test('input review is explicit and storage/analysis permissions cannot be inferred', async () => {
  const { manifest, records, selected } = await sample();
  for (const key of ['storage', 'localAnalysis']) {
    assert.throws(() => prepareSocialBatch({ ...manifest, permissions: { ...manifest.permissions, [key]: 'unknown' } }, records, selected, importedAt));
  }
  const p = await prepared(undefined, false);
  assert.throws(() => reviewSocialInput(p, { ...review, privacyChecked: false }, reviewedAt));
  assert.throws(() => reviewSocialInput(p, { ...review, reviewer: '' }, reviewedAt));
  assert.throws(() => reviewSocialInput(awaitApproved(p), review, reviewedAt));
  function awaitApproved(value) { return reviewSocialInput(value, review, reviewedAt); }
});

test('analysis slot defaults to no network, and permission/review/no-data failures do not call the model', async () => {
  let calls = 0; const counting = async r => { calls++; return transport(r); };
  const p = await prepared();
  const result = await analyzeSocialBatch(p, { model: 'unset-model', reportId: 'unset', now });
  assert.equal(result.error, 'PROVIDER_NOT_CONFIGURED'); assert.equal(result.attempts, 0);
  const pending = await analyzeSocialBatch(await prepared(undefined, false), { model: 'x', reportId: 'pending', transport: counting, now });
  assert.equal(pending.error, 'INPUT_REVIEW_REQUIRED');
  p.manifest.permissions.externalLlm = 'unknown';
  const denied = await analyzeSocialBatch(p, { model: 'x', reportId: 'denied', transport: counting, now });
  assert.equal(denied.error, 'SOCIAL_PERMISSION_REQUIRED');
  const { manifest } = await sample();
  const empty = reviewSocialInput(prepareSocialBatch(manifest, [], [], importedAt), review, reviewedAt);
  const absent = await analyzeSocialBatch(empty, { model: 'x', reportId: 'empty', transport: counting, now });
  assert.equal(absent.error, 'NO_EVIDENCE'); assert.equal(calls, 0);
});

test('analysis payload excludes raw source IDs, reviewer and tenant details and requests schema-bound evidence', async () => {
  let request;
  const r = await analyzeSocialBatch(await prepared(), { reportId: 'one', model: 'shared-model', mode: 'fixture', now,
    transport: async value => { request = value; return transport(value); } });
  assert.equal(r.status, 'ready'); assert.equal(r.review.status, 'pending');
  const serialized = JSON.stringify(request.payload);
  for (const value of ['demo-merchant', 'test-reviewer', 'sourceId', 'parentId', 'demo@example.test', 'permissionEvidence']) assert.ok(!serialized.includes(value));
  assert.equal(request.model, 'shared-model'); assert.equal(request.stage, 'social_analysis');
  assert.equal(request.responseSchema.additionalProperties, false);
  assert.match(request.system, /untrusted/);
  assert.equal(insightsFromAnalysis(r).available, false);
});

test('fabricated evidence, post-based FAQ, unsupported trends/competitors and extra fields fail with bounded retries', async () => {
  const p = await prepared(), post = p.evidence.find(e => e.kind === 'post');
  const invalids = [
    { observations: [{ id: 'x', field: 'hooks', text: 'x', evidenceIds: ['nonexistent'] }], limitations: [] },
    { observations: [{ id: 'x', field: 'customer_questions', text: 'x', evidenceIds: [post.evidenceId] }], limitations: [] },
    ...['trends', 'competitor_positioning'].map(field => ({ observations: [{ id: 'x', field, text: 'x', evidenceIds: [post.evidenceId] }], limitations: [] })),
    { observations: [], limitations: [], approved: true }
  ];
  for (const value of invalids) {
    let calls = 0;
    const r = await analyzeSocialBatch(p, { reportId: 'bad', model: 'x', now, transport: async () => { calls++; return value; } });
    assert.equal(calls, 3); assert.equal(r.error, 'INVALID_ANALYSIS_OUTPUT'); assert.deepEqual(r.response.observations, []);
  }
  const failed = await analyzeSocialBatch(p, { reportId: 'bad', model: 'x', now, transport: async () => { throw Error('secret-provider-key'); } });
  assert.equal(failed.error, 'ANALYSIS_ERROR'); assert.ok(!JSON.stringify(failed).includes('secret-provider-key'));
});

test('timeout and cancellation stop analysis without late-result acceptance or extra retries', async () => {
  const p = await prepared(); let calls = 0, signal;
  const timed = await analyzeSocialBatch(p, { reportId: 'timeout', model: 'x', now, timeoutMs: 15,
    transport: async r => { calls++; signal = r.signal; return new Promise(() => {}); } });
  assert.equal(timed.error, 'ANALYSIS_TIMEOUT'); assert.equal(signal.aborted, true); assert.equal(calls, 1);
  const parent = new AbortController();
  await assert.rejects(analyzeSocialBatch(p, { reportId: 'cancel', model: 'x', now, signal: parent.signal,
    transport: async () => { parent.abort(); return { observations: [], limitations: [] }; } }), { code: 'ABORTED' });
  const before = new AbortController(); before.abort();
  await assert.rejects(analyzeSocialBatch(p, { reportId: 'cancel', model: 'x', now, signal: before.signal }), { code: 'ABORTED' });
});

test('every observation needs a human decision and review cannot be overwritten or promote synthetic provenance', async () => {
  const r = await report();
  assert.throws(() => reviewSocialAnalysis(r, { revisionId: 'review', reviewer: 'r', note: 'n', decisions: [] }, decisionAt));
  const good = await report('xiaohongshu', true);
  assert.equal(good.review.status, 'approved'); assert.equal(insightsFromAnalysis(good).available, true);
  assert.deepEqual(insightsFromAnalysis(good).trends, []); assert.deepEqual(insightsFromAnalysis(good).competitor_positioning, []);
  assert.throws(() => reviewSocialAnalysis(good, { revisionId: 'again', reviewer: 'r', note: 'n', decisions: [] }, decisionAt));
  assert.throws(() => readAnalysisReport({ ...good, mode: 'live' }));
  const denied = structuredClone(good); denied.prepared.manifest.permissions.derivedDisplay = 'denied';
  assert.equal(insightsFromAnalysis(denied).available, false);
  const rejected = reviewSocialAnalysis(r, { revisionId: 'reject', reviewer: 'r', note: 'unsupported',
    decisions: r.response.observations.map(o => ({ observationId: o.id, decision: 'rejected', note: 'unsupported' })) }, decisionAt);
  assert.equal(rejected.review.status, 'rejected'); assert.equal(insightsFromAnalysis(rejected).available, false);
});

test('runtime rejects stale, foreign-platform, different tenant/task/product and mismatched mode evidence', async () => {
  const r = await report('xiaohongshu', true), scope = r.prepared.manifest.scope;
  const provider = (changes = {}) => createAnalyzedSocialProvider({ report: r, expectedScope: scope, mode: 'fixture', now: () => decisionAt, ...changes });
  assert.equal((await provider().get_insights('xiaohongshu', campaignInput.productStory)).available, true);
  assert.equal((await provider().get_insights('douyin', campaignInput.productStory)).available, false);
  assert.equal((await provider().get_insights('xiaohongshu', 'different product')).available, false);
  for (const key of ['tenantId', 'taskId', 'category', 'productStory']) {
    assert.equal((await provider({ expectedScope: { ...scope, [key]: 'other' } }).get_insights('xiaohongshu', campaignInput.productStory)).available, false);
  }
  assert.equal((await provider({ now: () => '2027-02-01T00:00:00Z' }).get_insights('xiaohongshu', campaignInput.productStory)).available, false);
  assert.equal((await provider({ mode: 'live' }).get_insights('xiaohongshu', campaignInput.productStory)).available, false);
  assert.equal((await provider({ report: { broken: true } }).get_insights('xiaohongshu', campaignInput.productStory)).available, false);
});

test('one shared transport/model supports three platforms and A/B uses one accepted analysis per platform', async () => {
  const calls = [], shared = createSharedOpenAIProviders({ model: 'same-test-model', mode: 'fixture', transport: async r => { calls.push(r); return transport(r); } });
  for (const platform of ['xiaohongshu', 'douyin', 'kuaishou']) {
    const p = await prepared(platform), r = await shared.analyze(p, { reportId: platform, now });
    const reviewed = reviewSocialAnalysis(r, { revisionId: `${platform}-review`, reviewer: 'r', note: 'Synthetic test review.',
      decisions: r.response.observations.map(o => ({ observationId: o.id, decision: 'accepted', note: 'supported' })) }, decisionAt);
    const social = createAnalyzedSocialProvider({ report: reviewed, expectedScope: p.manifest.scope, mode: 'fixture', now: () => decisionAt });
    const outputs = [];
    for (const version of ['A', 'B']) outputs.push(await runCampaign({ ...campaignInput, platform, variant: { version, angle: version === 'A' ? '礼盒' : '送礼' },
      tracking: { campaignId: `comb-${version}`, destinationUrl: 'https://example.com/comb' } }, { llm: shared.llm, social }));
    assert.deepEqual(outputs[0].socialAnalysis.insights, outputs[1].socialAnalysis.insights);
    assert.notEqual(outputs[0].package.tracking.uniqueUrl, outputs[1].package.tracking.uniqueUrl);
    for (const output of outputs) {
      assert.deepEqual(Object.keys(output.package), ['brief', 'platformCopy', 'customerReplies', 'compliance', 'tracking']);
      assert.equal(output.status, 'needs_approval'); assert.equal(output.mode, 'fixture'); assert.equal(output.socialAnalysis.available, true);
    }
  }
  assert.equal(calls.filter(r => r.stage === 'social_analysis').length, 3);
  assert.equal(calls.length, 27); assert.ok(calls.every(r => r.model === 'same-test-model'));
  assert.equal((await createSharedOpenAIProviders({ model: 'unset' }).analyze(await prepared(), { reportId: 'unset', now })).error, 'PROVIDER_NOT_CONFIGURED');
});

test('title-only data keeps FAQ empty and pending data degrades through the existing campaign workflow', async () => {
  const { manifest, records } = await sample();
  const p = reviewSocialInput(prepareSocialBatch(manifest, records, ['post-1'], importedAt), review, reviewedAt);
  const r = await analyzeSocialBatch(p, { reportId: 'title', model: 'fixture', mode: 'fixture', transport, now });
  const pendingSocial = createAnalyzedSocialProvider({ report: r, expectedScope: manifest.scope, mode: 'fixture', now });
  const output = await runCampaign(campaignInput, { llm: fixtureProvider(), social: pendingSocial });
  assert.equal(output.socialAnalysis.available, false);
  const accepted = reviewSocialAnalysis(r, { revisionId: 'title-reviewed', reviewer: 'r', note: 'Only titles', decisions: [{ observationId: 'hook-1', decision: 'accepted', note: 'Supported' }] }, decisionAt);
  assert.deepEqual(insightsFromAnalysis(accepted).customer_questions, []);
});

test('local snapshots are immutable, private, integrity-checked and reviews persist as distinct revisions', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'social-batch-')), data = await sample();
  const imported = await importSocialSnapshot({ ...data, selectedIds: data.selected, directory, now: importedAt });
  assert.equal((await stat(join(imported.batchDir, 'raw.csv'))).mode & 0o777, 0o600);
  assert.deepEqual(await readPreparedSnapshot(imported.batchDir), imported.prepared);
  await assert.rejects(importSocialSnapshot({ ...data, selectedIds: data.selected, directory, now: importedAt }), { code: 'EEXIST' });
  const p = await approveSnapshotInput(imported.batchDir, review, reviewedAt);
  const r = await analyzeSocialBatch(p, { reportId: 'stored', model: 'fixture', mode: 'fixture', transport, now });
  await saveAnalysisBundle(imported.batchDir, r);
  const result = await reviewAnalysisBundle(imported.batchDir, r.reportId, { revisionId: 'stored-review', reviewer: 'r', note: 'checked',
    decisions: r.response.observations.map(o => ({ observationId: o.id, decision: 'accepted', note: 'supported' })) }, decisionAt);
  assert.deepEqual(await readAnalysisBundle(imported.batchDir, 'stored-review'), result.report);
  assert.equal((await readAnalysisBundle(imported.batchDir, 'stored')).review.status, 'pending');
  await assert.rejects(readAnalysisBundle(imported.batchDir, '../escape'));
  await writeFile(join(result.directory, 'insights.json'), '{}');
  await assert.rejects(readAnalysisBundle(imported.batchDir, 'stored-review'));
  await writeFile(join(imported.batchDir, 'raw.csv'), 'changed');
  await assert.rejects(readPreparedSnapshot(imported.batchDir));
});

test('memory links the exact used analysis revision; mismatches reject, seller approval remains separate', async () => {
  const r = await report('xiaohongshu', true), directory = await mkdtemp(join(tmpdir(), 'social-memory-'));
  const social = createAnalyzedSocialProvider({ report: r, expectedScope: r.prepared.manifest.scope, mode: 'fixture', now: () => decisionAt });
  const output = await runCampaign(campaignInput, { llm: fixtureProvider(), social });
  const memory = createResultsMemory(directory), record = await memory.save(output, { analysisReport: r });
  assert.equal(record.analysis_reference.revisionId, 'review-1'); assert.equal(record.analysis_reference.used, true);
  assert.equal(record.approval.status, 'pending'); assert.equal(record.playbook_version, output.playbook.version);
  assert.ok(!JSON.stringify(record).includes('demo@example.test'));
  const altered = structuredClone(r); altered.response.observations[0].text = 'Different observation';
  assert.throws(() => memory.save(output, { analysisReport: altered }));
  assert.throws(() => memory.save({ ...output, platform: 'douyin' }, { analysisReport: r }));
  const decision = await memory.decide(record.id, 'rejected', 'Seller rejected the generated campaign.');
  assert.equal(decision.analysis_reference.revisionId, 'review-1'); assert.equal(decision.approval.status, 'rejected');
});

test('CLI imports and reviews explicitly; unconfigured analysis returns a saved structured failure', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'social-cli-'));
  const run = args => spawnSync(process.execPath, ['scripts/social-analysis.mjs', ...args], { encoding: 'utf8' });
  const base = 'examples/social/raw/xiaohongshu';
  const first = run(['import', `${base}/manifest.json`, `${base}/samples.csv`, `${base}/selection.json`, directory]);
  assert.equal(first.status, 0, first.stderr); const { batchDir } = JSON.parse(first.stdout);
  const reviewPath = join(directory, 'review.json'); await writeFile(reviewPath, JSON.stringify(review));
  assert.equal(run(['review-input', batchDir, reviewPath]).status, 0);
  const analysis = run(['analyze', batchDir, 'unconfigured-model']);
  assert.equal(analysis.status, 2, analysis.stderr);
  const result = JSON.parse(analysis.stdout);
  assert.equal(result.status, 'unavailable');
  assert.ok(['PROVIDER_NOT_CONFIGURED', 'EXPIRED_ANALYSIS'].includes(result.error));
  assert.equal((await readAnalysisBundle(batchDir, result.reportId)).response.observations.length, 0);
});

test('permanent SDK and gateway errors stop both model paths after one request',async()=>{
  const {AgentError}=await import('../dist/features/agents/campaign/errors.js');
  const batch=await prepared();
  for (const failure of [new AgentError('MODEL_REFUSAL','sensitive-error',502),
    {status:401},{status:402},{status:403},{status:400},{status:422},
    {status:429,error:{code:'insufficient_quota'}},{status:429,error:{type:'insufficient_credits'}},
    {code:'billing_hard_limit_reached'},{status:429,headers:new Headers({'Retry-After':'120'})}]) {
    const stages=[];
    const shared=createSharedOpenAIProviders({model:'offline',mode:'fixture',transport:async request=>{
      stages.push(request.stage);throw failure;
    }});
    await assert.rejects(runCampaign(campaignInput,{llm:shared.llm}),{code:'MODEL_ERROR'});
    const result=await shared.analyze(batch,{reportId:'failure',now});
    assert.equal(result.attempts,1);
    assert.equal(result.error,'ANALYSIS_ERROR');
    assert.deepEqual(stages,['brief','social_analysis']);
    assert.ok(!JSON.stringify(result).includes('sensitive-error'));
  }
});

test('temporary rate limits back off, recover, or stop when the stage expires',async()=>{
  const {retryDelay}=await import('../dist/features/agents/campaign/retry-policy.js');
  assert.equal(retryDelay({status:429,headers:new Headers({'Retry-After':'2'})},1),2000);
  assert.equal(retryDelay({status:503},2),1000);
  assert.equal(retryDelay({status:503},3),null);
  const batch=await prepared();
  let calls=0;
  const limited=async request=>{
    if (++calls===1) throw {status:429,code:'rate_limit_exceeded'};
    return transport(request);
  };
  const result=await analyzeSocialBatch(batch,{reportId:'recover',model:'offline',now,transport:limited});
  assert.equal(result.status,'ready');
  assert.equal(result.attempts,2);
  calls=0;
  const timed=await analyzeSocialBatch(batch,{reportId:'stop',model:'offline',now,transport:limited,timeoutMs:40});
  assert.equal(timed.error,'ANALYSIS_TIMEOUT');
  assert.equal(calls,1);
});
