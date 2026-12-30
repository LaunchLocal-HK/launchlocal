import test from 'node:test';
import assert from 'node:assert/strict';
import { runCampaign } from '../dist/features/agents/campaign/workflow.js';
import { contentFields, replyTopics } from '../dist/features/agents/campaign/campaignOutput.js';
import { fixtureProvider, campaignInput } from '../examples/xiaohongshu/fixture-provider.mjs';
import { copyAssetSchema, campaignOutputSchema, assertSchema } from '../dist/features/agents/campaign/schemas.js';

const asset = text => ({ text, sourceFactIds: ['product-story'], missingInformation: [] });
const content = () => ({
  hook: '了解这款木梳', caption: campaignInput.productStory,
  shortVideoScript: `展示商品。口播：${campaignInput.productStory}`,
  communityPost: `${campaignInput.productStory} 想了解哪项信息？`,
  landingPageCopy: campaignInput.productStory,
  sourceFactIds: ['product-story'], missingInformation: [], decodedTradeTerms: []
});
const replies = Object.fromEntries(replyTopics.map(topic => [topic, asset('请向商家确认。')]));
const run = (overrides = {}, input = {}) => runCampaign({ ...campaignInput, ...input }, { llm: fixtureProvider(overrides) });

test('legacy PR12-shaped provider still works without opting in to complete mode', async () => {
  const { outputProfile, brandTone, claimsToAvoid, campaignGoal, ...legacy } = campaignInput;
  const llm = fixtureProvider({ platform_copy: asset('旧版本正文'), customer_replies: replies });
  const output = await runCampaign(legacy, { llm, llmJudge: false });
  assert.deepEqual(llm.calls[1].responseSchema, copyAssetSchema);
  assert.equal(output.outputProfile, 'legacy');
  assert.equal(output.caption, '旧版本正文');
  assert.equal(output.package.platformCopy.text, '旧版本正文');
  assert.equal(output.package.platformCopy.caption, '旧版本正文');
  assert.equal(output.package.platformCopy.hook, '');
  assert.equal(output.package.compliance.assets.length, 6);
  assert.ok(output.package.compliance.warnings.some(w => w.includes('Legacy')));
  assertSchema(output, campaignOutputSchema);
});

test('complete mode refuses a legacy response and missing mandatory content slots', async () => {
  await assert.rejects(run({ platform_copy: asset('正文') }), { code: 'INVALID_MODEL_OUTPUT' });
  for (const field of [...contentFields, 'decodedTradeTerms']) {
    const partial = content(); delete partial[field];
    await assert.rejects(run({ platform_copy: partial }), { code: 'INVALID_MODEL_OUTPUT' });
  }
});

test('all new public assets and trade explanations enter compliance; forbidden new script blocks approval', async () => {
  const copy = content();
  copy.shortVideoScript = '保证防脱发';
  copy.decodedTradeTerms = [{ term: '礼盒', explanation: '本例包含梳子、礼盒和寓意卡。', sourceFactIds: ['product-story'] }];
  const llm = fixtureProvider({ platform_copy: copy, customer_replies: replies });
  const output = await runCampaign(campaignInput, { llm });
  const judge = llm.calls.find(call => call.stage === 'compliance');
  assert.equal(judge.payload.assets.length, 11);
  for (const id of ['platformCopy', 'platformCopy.hook', 'platformCopy.shortVideoScript', 'platformCopy.communityPost', 'platformCopy.landingPageCopy', 'platformCopy.decodedTradeTerms.0'])
    assert.ok(judge.payload.assets.some(a => a.id === id));
  assert.equal(judge.payload.deterministicChecks.find(a => a.id === 'platformCopy.shortVideoScript').validation.outcome, 'blocked');
  assert.equal(output.package.compliance.outcome, 'blocked');
  assert.ok(output.package.compliance.flags.some(f => f.assetId === 'platformCopy.shortVideoScript' && f.rule === 'merchant_claims_to_avoid'));
});

test('empty complete slots remain blocked and are not silently filled from caption', async () => {
  const copy = { ...content(), communityPost: '', missingInformation: ['communityPost 缺少素材'] };
  const output = await run({ platform_copy: copy, customer_replies: replies });
  assert.equal(output.package.platformCopy.communityPost, '');
  assert.equal(output.package.compliance.outcome, 'blocked');
  assert.ok(output.package.compliance.assets.find(a => a.id === 'platformCopy.communityPost').validation.checks.some(c => c.id === 'text_present' && c.status === 'fail'));
});

test('unknown fact references in term explanations and rewrites are rejected', async () => {
  await assert.rejects(run({ platform_copy: { ...content(), decodedTradeTerms: [{ term: '词', explanation: '解释', sourceFactIds: ['unknown'] }] } }), { code: 'UNKNOWN_FACT_REFERENCE' });
  await assert.rejects(run({ compliance: { assets: [{ id: 'platformCopy', audit: { checklistResults: [] }, rewrites: [{ ruleId: 'fact_consistency', ...asset('正文'), sourceFactIds: ['unknown'] }] }] } }), { code: 'UNKNOWN_FACT_REFERENCE' });
});

test('a rewrite is checked, marked needs_review, and never substituted into the original', async () => {
  const copy = { ...content(), caption: '保证防脱发' };
  const output = await run({ platform_copy: copy, customer_replies: replies, compliance: { assets: [{
    id: 'platformCopy', audit: { checklistResults: [] },
    rewrites: [{ ruleId: 'merchant_claims_to_avoid', ...asset(campaignInput.productStory) }]
  }] } });
  const flag = output.package.compliance.flags.find(f => f.assetId === 'platformCopy' && f.rule === 'merchant_claims_to_avoid');
  assert.equal(flag.safeRewrite, campaignInput.productStory);
  assert.equal(flag.rewriteStatus, 'needs_review');
  assert.ok(flag.rewriteChecks.some(c => c.id === 'fact_consistency' && c.status === 'not_assessed'));
  assert.equal(output.package.platformCopy.text, '保证防脱发');
  assert.equal(output.package.compliance.outcome, 'blocked');
});

test('a rewrite containing prohibited claims or missing facts is withheld', async () => {
  for (const proposal of [asset('保证防脱发'), { ...asset(campaignInput.productStory), missingInformation: ['无法核实'] }]) {
    const output = await run({ compliance: { assets: [{ id: 'platformCopy', audit: { checklistResults: [] }, rewrites: [{ ruleId: 'fact_consistency', ...proposal }] }] } });
    const flag = output.package.compliance.flags.find(f => f.assetId === 'platformCopy' && f.rule === 'fact_consistency');
    assert.equal(flag.safeRewrite, ''); assert.equal(flag.rewriteStatus, 'blocked');
  }
});

test('duplicate/unknown rewrite rules fail rather than silently overriding audit suggestions', async () => {
  const proposal = { ruleId: 'fact_consistency', ...asset(campaignInput.productStory) };
  for (const rewrites of [[proposal, proposal], [{ ...proposal, ruleId: 'invented_rule' }]])
    await assert.rejects(run({ compliance: { assets: [{ id: 'platformCopy', audit: { checklistResults: [] }, rewrites }] } }), { code: 'INVALID_MODEL_OUTPUT' });
});

test('rules-only mode has explicit unassessed flags and no invented rewrite', async () => {
  const output = await runCampaign(campaignInput, { llm: fixtureProvider(), llmJudge: false });
  const flag = output.package.compliance.flags.find(f => f.rule === 'fact_consistency');
  assert.equal(flag.riskLevel, 'high_requires_native_review');
  assert.equal(flag.safeRewrite, ''); assert.equal(flag.rewriteStatus, 'not_provided');
});

test('A/B directions reach every stage with identical facts and distinct deterministic attribution', async () => {
  const input = structuredClone(campaignInput);
  const providers = [fixtureProvider(), fixtureProvider()];
  const variants = [{ version: 'A', angle: '先介绍图案' }, { version: 'B', angle: '先介绍包含物' }];
  const results = await Promise.all(variants.map((variant, i) => runCampaign({ ...input, variant }, { llm: providers[i] })));
  assert.deepEqual(input, campaignInput);
  for (let i = 0; i < 2; i++) for (const call of providers[i].calls) {
    assert.deepEqual(call.payload.input.variant, variants[i]);
    assert.equal(call.payload.input.brandTone, input.brandTone);
    assert.deepEqual(call.payload.input.claimsToAvoid, input.claimsToAvoid);
    assert.deepEqual(call.payload.input.productFacts, providers[0].calls[0].payload.input.productFacts);
  }
  assert.notEqual(results[0].caption, results[1].caption);
  assert.deepEqual(results[0].package.customerReplies, results[1].package.customerReplies);
  for (const field of ['url', 'promoCode', 'dmKeyword']) assert.notEqual(results[0].package.tracking[field], results[1].package.tracking[field]);
  for (let i = 0; i < 2; i++) {
    const tracking = results[i].package.tracking;
    assert.equal(tracking.campaignId, input.tracking.campaignId);
    assert.equal(new URL(tracking.url).searchParams.get('utm_content'), variants[i].version);
    assert.equal(tracking.qrCode, tracking.url); assert.equal(tracking.uniqueUrl, tracking.url);
  }
});

test('invalid variant, claim list, profile and tracking prefix fail before provider calls', async () => {
  for (const patch of [
    { variant: { version: 'C', angle: '图案' } }, { variant: { version: 'A', angle: ' ' } },
    { claimsToAvoid: [' '] }, { outputProfile: 'anything' },
    { tracking: { ...campaignInput.tracking, codePrefix: '../bad' } }
  ]) {
    const llm = fixtureProvider(); await assert.rejects(runCampaign({ ...campaignInput, ...patch }, { llm }));
    assert.equal(llm.calls.length, 0);
  }
});

test('missing tracking does not fabricate a URL, QR payload, promo code or keyword', async () => {
  const { tracking, ...input } = campaignInput;
  const output = await runCampaign(input, { llm: fixtureProvider() });
  for (const key of ['url', 'uniqueUrl', 'qrCode', 'promoCode', 'dmKeyword']) assert.equal(output.package.tracking[key], '');
  assert.equal(output.package.tracking.status, 'needs_configuration');
});
