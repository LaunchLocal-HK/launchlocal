import test from 'node:test';
import assert from 'node:assert/strict';
import { runCampaign } from '../dist/features/agents/campaign/workflow.js';
import { createCampaignPost } from '../dist/features/agents/campaign/http.js';
import { unconfiguredProvider } from '../dist/features/agents/campaign/provider.js';
import { playbooks } from '../dist/features/agents/playbooks/index.js';
import { assertSchema } from '../dist/features/agents/campaign/schemas.js';
import { campaignOutputSchema } from '../dist/features/agents/campaign/schemas.js';
import { fixtureProvider, campaignInput } from '../examples/xiaohongshu/fixture-provider.mjs';

const socialResult = {
  available: true, summary: '固定测试分析，不代表实时社媒数据。', reason: '',
  sources: [{ url: 'https://example.com/social-source', observedAt: '2026-12-28T09:00:00Z' }]
};
const request = body => new Request('http://localhost/api/campaign/package', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
});
const copy = text => ({ text, sourceFactIds: ['product-story'], missingInformation: [] });

for (const platform of Object.keys(playbooks)) test(`five roles share one provider and obey package schema: ${platform}`, async () => {
  const llm = fixtureProvider();
  const output = await runCampaign({ ...campaignInput, platform }, { llm });
  assertSchema(output, campaignOutputSchema);
  assert.deepEqual(llm.calls.map(call => call.stage), ['brief', 'platform_copy', 'customer_replies', 'compliance']);
  assert.deepEqual(Object.keys(output.package), ['brief', 'platformCopy', 'customerReplies', 'compliance', 'tracking']);
  assert.equal(output.trace.length, 5);
  assert.equal(output.trace.at(-1).kind, 'code');
  assert.equal(output.caption, output.package.platformCopy.text);
  assert.equal(output.status, 'needs_approval');
  assert.equal(output.socialAnalysis.available, false);
  assert.equal(output.provenance.social, 'unavailable');
  assert.equal(output.mode, 'fixture');
  assert.equal(llm.calls[0].payload.playbook.id, platform);
  assert.deepEqual(llm.calls[1].payload.package.brief, output.package.brief);
  assert.deepEqual(llm.calls[3].payload.package.customerReplies, output.package.customerReplies);
  assert.deepEqual(Object.keys(llm.calls[0].payload.package), []);
});

test('external service is called exactly once; all four model roles reuse its output', async () => {
  const llm = fixtureProvider();
  let count = 0;
  const social = { mode: 'fixture', async analyze({ input, signal }) {
    count++; assert.equal(input.platform, 'xiaohongshu'); assert.equal(signal.aborted, false); return socialResult;
  } };
  const output = await runCampaign(campaignInput, { llm, social });
  assert.equal(count, 1); assert.equal(llm.calls.length, 4);
  for (const call of llm.calls) assert.deepEqual(call.payload.socialAnalysis, socialResult);
  assert.equal(output.trace[0].kind, 'external_api'); assert.equal(output.trace.length, 6);
  assertSchema(output, campaignOutputSchema);
});

test('mixed fixture social and live generation cannot be labelled entirely live', async () => {
  const llm = fixtureProvider(); llm.mode = 'live';
  const output = await runCampaign(campaignInput, { llm, social: { mode: 'fixture', async analyze() { return socialResult; } } });
  assert.equal(output.mode, 'fixture'); assert.equal(output.provenance.generation, 'live');
});

test('UTMs are deterministic, preserve unrelated query/fragment and replace old attribution', async () => {
  const output = await runCampaign({ ...campaignInput, tracking: {
    ...campaignInput.tracking, destinationUrl: 'https://example.com/p?variant=gift&utm_source=old&utm_source=older#details'
  } }, { llm: fixtureProvider() });
  const url = new URL(output.package.tracking.url);
  assert.deepEqual(url.searchParams.getAll('utm_source'), ['xiaohongshu']);
  assert.equal(url.searchParams.get('utm_medium'), 'social');
  assert.equal(url.searchParams.get('utm_campaign'), 'gift_box_demo');
  assert.equal(url.searchParams.get('variant'), 'gift'); assert.equal(url.hash, '#details');
  assert.equal(output.package.tracking.status, 'ready');
});

test('missing tracking and merchant facts stay visibly incomplete without inventions', async () => {
  const { tracking, ...input } = campaignInput;
  const output = await runCampaign(input, { llm: fixtureProvider() });
  assert.equal(output.package.tracking.status, 'needs_configuration');
  assert.equal(output.package.tracking.url, '');
  assert.match(output.package.customerReplies.stock.text, /多少件？$/);
  assert.ok(output.package.customerReplies.stock.missingInformation.length);
  assert.equal(output.package.compliance.outcome, 'needs_review');
});

test('invalid tracking, injected analysis/approval, and platform conflicts fail before paid calls', async () => {
  for (const input of [
    { ...campaignInput, tracking: { campaignId: 'ok', destinationUrl: 'javascript:alert(1)' } },
    { ...campaignInput, tracking: { campaignId: 'ok', destinationUrl: 'https://user:pass@example.com' } },
    { ...campaignInput, tracking: { campaignId: 'x&y=z', destinationUrl: 'https://example.com' } },
    { ...campaignInput, tracking: { campaignId: 'missing-url' } },
    { ...campaignInput, socialAnalysis: socialResult }, { ...campaignInput, status: 'approved' },
    { ...campaignInput, platform: 'douyin', targetMarket: 'XHS' }
  ]) {
    const llm = fixtureProvider(); let socialCalls = 0;
    await assert.rejects(runCampaign(input, { llm, social: { mode: 'fixture', async analyze() { socialCalls++; return socialResult; } } }));
    assert.equal(llm.calls.length, 0); assert.equal(socialCalls, 0);
  }
});

test('invalid social output degrades to unavailable without fabricating observations', async () => {
  for (const result of [
    { ...socialResult, sources: [] }, { ...socialResult, available: false },
    { ...socialResult, sources: [{ url: 'javascript:bad', observedAt: 'today' }] },
    { ...socialResult, sources: [{ url: 'https://example.com', observedAt: 'unknown' }] }
  ]) {
    const llm = fixtureProvider();
    const output = await runCampaign(campaignInput, { llm, social: { mode: 'fixture', async analyze() { return result; } } });
    assert.equal(output.socialAnalysis.available, false);
    assert.equal(output.socialAnalysis.summary, '');
    assert.equal(llm.calls.length, 4);
  }
});

test('every writing role must return its schema and use known merchant fact IDs', async () => {
  for (const overrides of [
    { brief: {} }, { platform_copy: copy('') , brief: { objective: 'x', audienceHypothesis: 'x', contentAngle: 'x', sourceFactIds: ['unknown'], missingInformation: [] } },
    { platform_copy: { ...copy('invented'), sourceFactIds: ['unknown'] } },
    { customer_replies: {} },
    { customer_replies: Object.fromEntries(['price', 'stock', 'shipping', 'authenticity', 'afterSales'].map(topic => [topic, { ...copy('x'), sourceFactIds: ['unknown'] }])) }
  ]) await assert.rejects(runCampaign(campaignInput, { llm: fixtureProvider(overrides) }));
});

test('compliance audits customer replies too and checks evidence per asset', async () => {
  const registry = structuredClone(playbooks);
  Object.assign(registry.xiaohongshu.checklist.find(rule => rule.id === 'restricted_wording'), { configured: true, severity: 'error', terms: ['包邮'] });
  const replies = Object.fromEntries(['price', 'stock', 'shipping', 'authenticity', 'afterSales'].map(topic => [topic, copy(topic === 'shipping' ? '全国包邮' : '请确认资料')]));
  // Give the shipping claim a source so the independent playbook check is exercised.
  replies.shipping.sourceFactIds = ['shipping'];
  const output = await runCampaign({ ...campaignInput, productFacts: [{id:'shipping',text:'全国包邮'}] }, {
    playbooks: registry,
    llm: fixtureProvider({ customer_replies: replies, compliance: { assets: [{
      id: 'customerReplies.shipping', audit: { checklistResults: [{ id: 'fact_consistency', status: 'pass', evidence: campaignInput.productStory, note: '' }] }
    }] } })
  });
  const shipping = output.package.compliance.assets.find(asset => asset.id === 'customerReplies.shipping');
  assert.equal(shipping.validation.checks.find(check => check.id === 'restricted_wording').status, 'fail');
  assert.equal(shipping.validation.checks.find(check => check.id === 'fact_consistency').status, 'not_assessed');
  assert.equal(output.package.compliance.outcome, 'blocked');
  assert.equal(output.package.customerReplies.shipping.text, '全国包邮');
});

test('compliance cannot inject approvals, rewrite text or duplicate asset IDs', async () => {
  const row = { id: 'platformCopy', audit: { checklistResults: [] } };
  for (const compliance of [{ assets: [], status: 'approved' }, { assets: [], text: 'rewrite' }, { assets: [row, row] }, { assets: [{ ...row, id: 'unknown' }] }])
    await assert.rejects(runCampaign(campaignInput, { llm: fixtureProvider({ compliance }) }), { code: 'INVALID_MODEL_OUTPUT' });
});

test('adapter mutation cannot change shared state or input tracking', async () => {
  const llm = fixtureProvider(); const complete = llm.complete.bind(llm);
  const input = structuredClone(campaignInput);
  llm.complete = async req => {
    if (req.stage === 'platform_copy') { req.payload.package.brief.objective = 'mutated'; input.tracking.campaignId = 'mutated'; }
    return complete(req);
  };
  const output = await runCampaign(input, { llm });
  assert.notEqual(output.package.brief.objective, 'mutated');
  assert.equal(output.package.tracking.campaignId, 'gift_box_demo');
});

test('model and social timeouts are bounded even if adapters ignore abort', async () => {
  await assert.rejects(runCampaign(campaignInput, { timeoutMs: 5, llm: { mode: 'fixture', complete: () => new Promise(() => {}) } }), { code: 'MODEL_TIMEOUT', stage: 'brief' });
  const llm = fixtureProvider();
  const degraded = await runCampaign(campaignInput, { timeoutMs: 5, llm, social: { mode: 'fixture', analyze: () => new Promise(() => {}) } });
  assert.equal(degraded.socialAnalysis.available, false);
  assert.equal(llm.calls.length, 4);
});

test('abort prevents calls and propagates to an in-flight adapter', async () => {
  const controller = new AbortController(); controller.abort(); const llm = fixtureProvider();
  await assert.rejects(runCampaign(campaignInput, { llm }, controller.signal), { code: 'ABORTED' });
  assert.equal(llm.calls.length, 0);
  const active = new AbortController(); let received;
  await assert.rejects(runCampaign(campaignInput, { llm: { mode: 'fixture', async complete({ signal }) {
    received = signal; active.abort(); return new Promise(() => {});
  } } }, active.signal), { code: 'ABORTED' });
  assert.equal(received.aborted, true);
});

test('HTTP package route returns full package, 503 when unconfigured and redacts external failures', async () => {
  const response = await createCampaignPost({ llm: fixtureProvider() })(request(campaignInput));
  assert.equal(response.status, 200); assertSchema(await response.json(), campaignOutputSchema);
  const missing = await createCampaignPost({ llm: unconfiguredProvider })(request(campaignInput));
  assert.equal(missing.status, 503);
  const failed = await createCampaignPost({ llm: fixtureProvider(), social: { mode: 'live', async analyze() { throw Error('secret-token'); } } })(request(campaignInput));
  assert.equal(failed.status, 200);
  const body = await failed.json();
  assert.equal(body.socialAnalysis.available, false);
  assert.ok(!JSON.stringify(body).includes('secret-token'));
});
