import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createSocialAnalysisProvider, readInsights, unavailableInsights } from '../dist/features/agents/campaign/insights.js';
import { createOpenAIProvider, generate_package } from '../dist/features/agents/campaign/openai-provider.js';
import { loadPlaybook } from '../dist/features/agents/playbooks/loader.js';
import { runCampaign } from '../dist/features/agents/campaign/workflow.js';
import { copyAssetSchema } from '../dist/features/agents/campaign/schemas.js';
import { fixtureProvider, campaignInput } from '../examples/xiaohongshu/fixture-provider.mjs';
import { normalizeExport, readTrialFile, socialFromEnvironment } from '../scripts/lib/social-files.mjs';
import { createResultsMemory } from '../scripts/lib/results-memory.mjs';

const data = {
  source: 'synthetic-test-export', captured_at: '2026-12-28T09:00:00Z', available: true,
  trends: ['测试观察，不是真实趋势'], hooks: ['测试开场'], tone: ['清楚'], customer_questions: [], competitor_positioning: [], confidence: 'low'
};
const context = () => ({ stage: 'platform_copy', system: 'test', payload: { input: campaignInput }, signal: new AbortController().signal });
const validCopy = { text: '木梳', sourceFactIds: ['product-story'], missingInformation: [] };

test('standard insights preserve known data and strip stale content when unavailable', () => {
  assert.deepEqual(readInsights(data), data);
  assert.deepEqual(readInsights({ ...data, available: false }), unavailableInsights());
  for (const invalid of [{ ...data, source: '' }, { ...data, captured_at: 'today' }, { ...data, confidence: 'certain' }, { ...data, trends: [42] }])
    assert.throws(() => readInsights(invalid));
});

test('JSON/CSV imports preserve quoted content and enforce batch platform/source metadata', () => {
  assert.deepEqual(normalizeExport(JSON.stringify({ platform: 'xiaohongshu', insights: data }), '.json', 'xiaohongshu'), data);
  assert.equal(normalizeExport(JSON.stringify({ platform: 'douyin', insights: data }), '.json', 'xiaohongshu').available, false);
  const csv = '\uFEFFplatform,source,captured_at,category,text,confidence\r\nxiaohongshu,test,2026-12-28T09:00:00Z,hooks,"你好,\n他说""礼盒""",low\r\n';
  assert.deepEqual(normalizeExport(csv, '.csv', 'xiaohongshu').hooks, ['你好,\n他说"礼盒"']);
  assert.equal(normalizeExport(csv, '.csv', 'kuaishou').available, false);
  assert.throws(() => normalizeExport(csv.replace('category', 'unknown'), '.csv', 'xiaohongshu'));
  assert.throws(() => normalizeExport(csv.replace(',low', ',high') + 'xiaohongshu,other,2026-12-28T09:00:00Z,tone,x,low', '.csv', 'xiaohongshu'));
});

test('missing, malformed and oversized files degrade to empty insights without vendor errors', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'launchlocal-insights-'));
  assert.equal((await readTrialFile(join(directory, 'missing.csv'), 'xiaohongshu')).available, false);
  for (const [name, contents] of [['bad.json', '{'], ['big.json', 'x'.repeat(1024 * 1024 + 1)], ['bad.csv', 'platform,source\n"unfinished']]) {
    const file = join(directory, name); await writeFile(file, contents);
    assert.deepEqual(await readTrialFile(file, 'xiaohongshu'), unavailableInsights());
  }
});

test('environment mode selection leaves external HTTP slot unconfigured and local mode usable', async () => {
  const external = socialFromEnvironment({ SOCIAL_ANALYSIS_MODE: 'external_api', SOCIAL_ANALYSIS_BASE_URL: 'https://example.com', SOCIAL_ANALYSIS_API_KEY: 'not-a-real-key' });
  assert.equal((await external.get_insights('xiaohongshu', '木梳')).available, false);
  const local = socialFromEnvironment({ SOCIAL_ANALYSIS_MODE: 'trial_file', SOCIAL_ANALYSIS_FILE: 'examples/social/trial-export.fixture.csv' });
  assert.equal((await local.get_insights('xiaohongshu', '木梳')).available, true);
  assert.equal(local.mode, 'fixture');
  assert.throws(() => socialFromEnvironment({ SOCIAL_ANALYSIS_MODE: 'typo' }));
});

test('one social lookup feeds all stages, and unavailable context explicitly forbids fabrication', async () => {
  let calls = 0;
  const social = createSocialAnalysisProvider({ mode: 'trial_file', dataMode: 'fixture', readTrial: async (platform, query) => {
    calls++; assert.equal(platform, 'xiaohongshu'); assert.equal(query, campaignInput.productStory); return data;
  } });
  const llm = fixtureProvider();
  const output = await runCampaign(campaignInput, { llm, social });
  assert.equal(calls, 1); assert.deepEqual(output.socialAnalysis.insights, data);
  for (const call of llm.calls) {
    assert.deepEqual(call.payload.social_analysis_insights, data);
    assert.deepEqual(call.payload.product_facts, call.payload.input.productFacts);
    assert.deepEqual(call.payload.market_playbook, call.payload.playbook);
  }
  const absent = fixtureProvider();
  await runCampaign(campaignInput, { llm: absent });
  assert.equal(absent.calls[0].payload.constraints.social_analysis_available, false);
  assert.equal(absent.calls[0].payload.constraints.no_fabricated_trends, true);
});

test('social cancellation propagates rather than silently degrading', async () => {
  const controller = new AbortController(); controller.abort();
  const social = createSocialAnalysisProvider({ mode: 'external_api' });
  await assert.rejects(social.get_insights('xiaohongshu', '木梳', controller.signal), { code: 'ABORTED' });
});

test('OpenAI placeholder returns structured unconfigured errors without attempts', async () => {
  const result = await generate_package(context(), copyAssetSchema);
  assert.equal(result.ok, false); assert.equal(result.attempts, 0); assert.equal(result.data, null);
  assert.equal(result.error.code, 'PROVIDER_NOT_CONFIGURED');
  await assert.rejects(runCampaign(campaignInput, { llm: createOpenAIProvider() }), { code: 'PROVIDER_NOT_CONFIGURED' });
});

test('injected generation validates JSON Schema and retries at most twice with no fabricated content', async () => {
  let attempts = 0;
  const result = await generate_package(context(), copyAssetSchema, async request => {
    assert.deepEqual(request.responseSchema, copyAssetSchema);
    attempts++;
    if (attempts === 1) throw Error('secret-provider-error');
    if (attempts === 2) return { text: 42 };
    return validCopy;
  });
  assert.equal(result.ok, true); assert.equal(result.attempts, 3); assert.deepEqual(result.data, validCopy);
  let failures = 0;
  const failed = await generate_package(context(), copyAssetSchema, async () => { failures++; throw Error('secret-key'); });
  assert.equal(failures, 3); assert.equal(failed.ok, false); assert.equal(failed.data, null);
  assert.ok(!JSON.stringify(failed).includes('secret-key'));
});

test('generation abort stops retries', async () => {
  const controller = new AbortController(); let calls = 0;
  const result = await generate_package({ ...context(), signal: controller.signal }, copyAssetSchema, async () => {
    calls++; controller.abort(); throw Error('cancelled');
  });
  assert.equal(calls, 1); assert.equal(result.error.code, 'ABORTED');
});

test('playbook loader fills absent fields without discarding configured rules or promoting draft', () => {
  const book = loadPlaybook('test', { test: {} });
  assert.equal(book.defaultMarket, 'CN'); assert.equal(book.status, 'draft'); assert.ok(book.checklist.length);
  const existing = loadPlaybook('xiaohongshu');
  assert.equal(existing.version, '0.3.1-source-draft'); assert.equal(existing.checklist.length, 14);
  assert.throws(() => loadPlaybook('test', { test: { status: 'ready' } }), { code: 'INVALID_PLAYBOOK' });
});

test('rules-only compliance skips LLM judge and marks semantics unassessed', async () => {
  const llm = fixtureProvider();
  const output = await runCampaign(campaignInput, { llm, llmJudge: false });
  assert.deepEqual(llm.calls.map(call => call.stage), ['brief', 'platform_copy', 'customer_replies']);
  assert.equal(output.package.compliance.assets[0].validation.checks.find(row => row.id === 'fact_consistency').status, 'not_assessed');
  assert.equal(output.package.compliance.outcome, 'needs_review');
});

test('local results memory records pending decisions and refuses approving unresolved replies', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'launchlocal-memory-'));
  const memory = createResultsMemory(directory);
  const output = await runCampaign(campaignInput, { llm: fixtureProvider() });
  const record = await memory.save(output);
  assert.equal(record.approval.status, 'pending'); assert.equal(record.platform, 'xiaohongshu');
  assert.deepEqual(record.checks, output.package.compliance);
  await assert.rejects(memory.decide(record.id, 'approved', 'reviewed'), { code: 'APPROVAL_BLOCKED' });
  const rejected = await memory.decide(record.id, 'rejected', '缺少库存和售后资料');
  assert.equal(rejected.approval.status, 'rejected');
  assert.equal((await memory.read(record.id)).approval.status, 'rejected');
  await assert.rejects(memory.decide(record.id, 'approved', 'again'));
  await assert.rejects(memory.read('../escape'));
  // A separate complete fixture can receive an explicit seller decision; not an automated model approval.
  const topics = ['price', 'stock', 'shipping', 'authenticity', 'afterSales'];
  const complete = await runCampaign(campaignInput, { llm: fixtureProvider({ customer_replies: Object.fromEntries(topics.map(topic => [topic, validCopy])) }) });
  const ready = await memory.save(complete);
  assert.equal((await memory.decide(ready.id, 'approved', '测试商家已逐项人工复核，包括未评估项')).approval.status, 'approved');
});

test('import CLI writes standardized platform-bound JSON without overwriting an existing file', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'launchlocal-import-'));
  const destination = join(directory, 'insights.json');
  const args = ['scripts/import-insights.mjs', 'examples/social/trial-export.fixture.csv', 'xiaohongshu', destination];
  const first = spawnSync(process.execPath, args, { encoding: 'utf8' });
  assert.equal(first.status, 0, first.stderr);
  const converted = JSON.parse(await readFile(destination, 'utf8'));
  assert.equal(converted.platform, 'xiaohongshu'); assert.equal(converted.insights.available, true);
  assert.notEqual(spawnSync(process.execPath, args, { encoding: 'utf8' }).status, 0);
});
