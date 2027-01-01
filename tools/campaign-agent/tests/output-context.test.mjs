import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGenerationContext, runCampaign } from '../dist/features/agents/campaign/index.js';
import { fixtureProvider, campaignInput } from '../examples/xiaohongshu/fixture-provider.mjs';

test('content context preserves missing observation categories without a retrieval adapter', async () => {
  const llm = fixtureProvider();
  const output = await runCampaign(campaignInput, { llm });
  for (const call of llm.calls) {
    assert.deepEqual(call.payload.constraints.social_fields_with_observations, []);
    assert.deepEqual(call.payload.constraints.social_fields_without_observations,
      ['trends', 'hooks', 'tone', 'customer_questions', 'competitor_positioning']);
    assert.equal(call.payload.constraints.social_analysis_available, false);
  }
  assert.equal(output.outputProfile, 'complete');
  assert.deepEqual(Object.keys(output.package), ['brief', 'platformCopy', 'customerReplies', 'compliance', 'tracking']);
});

test('context reads only supplied observations, preserves partiality and isolates mutations', async () => {
  const llm = fixtureProvider();
  await runCampaign(campaignInput, { llm });
  const { input, playbook } = llm.calls[0].payload;
  const social = { available: true, summary: 'Synthetic context test', reason: '', sources: [], insights: {
    source: 'synthetic-test', captured_at: '2026-12-29T09:00:00Z', available: true,
    trends: [], hooks: ['test hook observation'], tone: [], customer_questions: [], competitor_positioning: [], confidence: 'low'
  } };
  const context = buildGenerationContext(input, playbook, social);
  assert.deepEqual(context.constraints.social_fields_with_observations, ['hooks']);
  assert.ok(context.constraints.social_fields_without_observations.includes('customer_questions'));
  context.social_analysis_insights.hooks.push('mutation');
  assert.deepEqual(social.insights.hooks, ['test hook observation']);
  const unavailable = buildGenerationContext(input, playbook, { ...social, available: false });
  assert.equal(unavailable.social_analysis_insights.available, false);
  assert.deepEqual(unavailable.constraints.social_fields_with_observations, []);
});
