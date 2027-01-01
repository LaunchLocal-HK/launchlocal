import test from 'node:test';
import assert from 'node:assert/strict';
import { runCampaign } from '../dist/features/agents/campaign/workflow.js';
import { createCampaignPost } from '../dist/features/agents/campaign/http.js';
import { validateText } from '../dist/features/agents/campaign/validation.js';
import { playbooks } from '../dist/features/agents/playbooks/index.js';
import { assertSchema, campaignOutputSchema } from '../dist/features/agents/campaign/schemas.js';
import { fixtureProvider, campaignInput } from '../examples/xiaohongshu/fixture-provider.mjs';

test('invalid merchant input and legacy-only fields fail before provider calls', async () => {
  const { platform, ...withoutPlatform } = campaignInput;
  for (const input of [
    withoutPlatform, { ...campaignInput, productStory: ' ' }, { ...campaignInput, productStory: 'x'.repeat(301) },
    { ...campaignInput, platform: '__proto__' }, { ...campaignInput, market: '' }, { ...campaignInput, locale: ' ' },
    { ...campaignInput, productFacts: [{ id: 'product-story', text: 'x' }] },
    { ...campaignInput, productFacts: [{ id: 'a', text: 'x' }, { id: 'a', text: 'y' }] },
    { ...campaignInput, productFacts: [{ id: 'x', text: 42 }] },
    { ...withoutPlatform, targetMarket: 'XHS' }, { ...campaignInput, trendBrief: { available: true } }
  ]) {
    const llm = fixtureProvider();
    await assert.rejects(runCampaign(input, { llm }));
    assert.equal(llm.calls.length, 0);
  }
});

test('defaults, normalized facts and merchant overrides reach every language task', async () => {
  const llm = fixtureProvider();
  const registry = structuredClone(playbooks);
  registry.xiaohongshu.toneGuidelines = ['测试风格'];
  const output = await runCampaign({ productStory: ' 木梳 ', platform: 'xiaohongshu', productFacts: [{ id: 'care', text: '不可浸水' }] }, { llm, playbooks: registry });
  assert.equal(output.market, 'CN'); assert.equal(output.locale, 'zh-CN');
  for (const call of llm.calls) {
    assert.deepEqual(call.payload.input.productFacts, [{ id: 'product-story', text: '木梳' }, { id: 'care', text: '不可浸水' }]);
    assert.deepEqual(call.payload.playbook.toneGuidelines, ['测试风格']);
  }
});

test('audit receives only active configured semantic rules, including platform-specific rules', async () => {
  for (const platform of Object.keys(playbooks)) {
    const llm = fixtureProvider();
    await runCampaign({ ...campaignInput, platform }, { llm });
    const audit = llm.calls.find(call => call.stage === 'compliance');
    assert.deepEqual(audit.payload.checklist, playbooks[platform].checklist.filter(rule => rule.enabled && rule.configured && rule.kind === 'semantic'));
    assert.ok(audit.payload.checklist.some(rule => rule.id.startsWith(platform === 'xiaohongshu' ? 'xhs_' : `${platform}_`)));
    assert.ok(!audit.payload.checklist.some(rule => rule.id.endsWith('_scope')));
  }
});

test('broad word matching warns, while an evidenced semantic error blocks', () => {
  for (const book of Object.values(playbooks)) {
    const ordinary = validateText('最近想了解这款木梳。', book, { checklistResults: [] });
    const hint = ordinary.checks.find(check => check.id === 'restricted_wording');
    assert.equal(hint.status, 'pass');
    assert.equal(validateText('最近见过最好的木梳',book,{checklistResults:[]}).checks.find(c=>c.id==='restricted_wording').status,'fail'); assert.equal(hint.severity, 'warning');
    assert.equal(ordinary.outcome, 'needs_review');
    const claim = '保证有效，买了一定好运。';
    const blocked = validateText(claim, book, { checklistResults: [{ id: 'absolute_and_health_claims', status: 'fail', evidence: claim, note: 'Fixture risk.' }] });
    assert.equal(blocked.outcome, 'blocked');
  }
});

test('missing, duplicate or invented semantic evidence never produces a pass', () => {
  const row = { id: 'fact_consistency', status: 'pass', evidence: 'invented', note: '' };
  for (const rows of [[], [row], [row, row]]) {
    const output = validateText('木梳', playbooks.xiaohongshu, { checklistResults: rows });
    assert.equal(output.checks.find(check => check.id === row.id).status, 'not_assessed');
  }
});

test('configured lengths and blocking terms are checked without modifying text', () => {
  const book = structuredClone(playbooks.xiaohongshu);
  Object.assign(book.checklist.find(rule => rule.id === 'length'), { configured: true, max: 2 });
  Object.assign(book.checklist.find(rule => rule.id === 'restricted_wording'), { severity: 'error', terms: ['礼盒'] });
  const output = validateText('木梳礼盒', book, { checklistResults: [] });
  assert.equal(output.outcome, 'blocked');
  assert.equal(output.checks.find(check => check.id === 'length').status, 'fail');
  assert.equal(output.checks.find(check => check.id === 'restricted_wording').status, 'fail');
});

test('invalid rule configuration and unconfigured ready playbooks fail before paid calls', async () => {
  for (const mutate of [book => book.checklist.push(book.checklist[0]), book => { book.status = 'ready'; }]) {
    const registry = structuredClone(playbooks); mutate(registry.xiaohongshu);
    const llm = fixtureProvider();
    await assert.rejects(runCampaign(campaignInput, { llm, playbooks: registry }), { code: 'INVALID_PLAYBOOK' });
    assert.equal(llm.calls.length, 0);
  }
});

test('invalid timeout configuration is rejected without a call', async () => {
  for (const timeoutMs of [0, -1, 60001, Infinity]) {
    const llm = fixtureProvider();
    await assert.rejects(runCampaign(campaignInput, { llm, timeoutMs }), { code: 'INVALID_TIMEOUT' });
    assert.equal(llm.calls.length, 0);
  }
});

test('HTTP rejects malformed, non-JSON and oversized payloads before model execution', async () => {
  const llm = fixtureProvider(); const post = createCampaignPost({ llm });
  assert.equal((await post(new Request('http://localhost', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' }))).status, 400);
  assert.equal((await post(new Request('http://localhost', { method: 'POST', body: 'x' }))).status, 415);
  assert.equal((await post(new Request('http://localhost', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ productStory: 'x'.repeat(70000) }) }))).status, 413);
  assert.equal(llm.calls.length, 0);
});

test('model errors are redacted and do not masquerade as successful fixtures', async () => {
  const post = createCampaignPost({ llm: { mode: 'live', async complete() { throw Error('secret-key'); } } });
  const response = await post(new Request('http://localhost', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(campaignInput) }));
  assert.equal(response.status, 502);
  assert.ok(!(await response.text()).includes('secret-key'));
});

test('canonical output schema rejects approvals and invalid trace values', async () => {
  const output = await runCampaign(campaignInput, { llm: fixtureProvider() });
  assertSchema(output, campaignOutputSchema);
  for (const mutate of [value => { value.status = 'approved'; }, value => { value.trace[0].durationMs = -1; }]) {
    const invalid = structuredClone(output); mutate(invalid);
    assert.throws(() => assertSchema(invalid, campaignOutputSchema), { code: 'INVALID_SCHEMA' });
  }
});
