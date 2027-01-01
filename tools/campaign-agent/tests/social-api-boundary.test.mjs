import test from 'node:test';
import assert from 'node:assert/strict';
import { createSocialApiProvider, runCampaign, unavailableInsights } from '../dist/features/agents/campaign/index.js';
import { fixtureProvider, campaignInput } from '../examples/xiaohongshu/fixture-provider.mjs';
import { socialFromEnvironment } from '../scripts/lib/social-files.mjs';

const partial = {
  source: 'synthetic-adapter-test', captured_at: '2026-12-29T09:00:00Z', available: true,
  trends: [], hooks: ['测试样本开头结构'], tone: [], customer_questions: [], competitor_positioning: [], confidence: 'low'
};

test('two-platform adapter calls each supported platform and never reuses observations on the third', async () => {
  const fetched = [], normalized = [];
  const social = createSocialApiProvider({
    supportedPlatforms: ['xiaohongshu', 'douyin'], dataMode: 'fixture',
    fetchData: async request => { fetched.push(request.platform); return { sample: request.platform }; },
    normalizeData: async (raw, request) => {
      normalized.push(request.platform);
      assert.equal(raw.sample, request.platform);
      assert.equal(request.query, campaignInput.productStory);
      return { ...partial, source: `synthetic-${request.platform}` };
    }
  });
  for (const platform of ['xiaohongshu', 'douyin', 'kuaishou']) {
    const llm = fixtureProvider();
    const output = await runCampaign({ ...campaignInput, platform }, { llm, social });
    assert.equal(output.socialAnalysis.available, platform !== 'kuaishou');
    assert.deepEqual(Object.keys(output.package), ['brief', 'platformCopy', 'customerReplies', 'compliance', 'tracking']);
    assert.equal(llm.calls.length, 4);
    if (platform === 'kuaishou') assert.deepEqual(output.socialAnalysis.insights, unavailableInsights());
    else assert.equal(output.socialAnalysis.insights.source, `synthetic-${platform}`);
  }
  assert.deepEqual(fetched, ['xiaohongshu', 'douyin']);
  assert.deepEqual(normalized, fetched);
});

test('partial observations stay partial in every generation stage, without raw payload leakage', async () => {
  const llm = fixtureProvider();
  const social = createSocialApiProvider({
    supportedPlatforms: ['xiaohongshu'], dataMode: 'fixture',
    fetchData: async () => ({ privateVendorField: 'not-for-generation' }),
    normalizeData: async () => partial
  });
  const output = await runCampaign(campaignInput, { llm, social });
  for (const call of llm.calls) {
    assert.deepEqual(call.payload.constraints.social_fields_with_observations, ['hooks']);
    assert.deepEqual(call.payload.constraints.social_fields_without_observations, ['trends', 'tone', 'customer_questions', 'competitor_positioning']);
    assert.equal(call.payload.constraints.social_analysis_available, true);
    assert.deepEqual(call.payload.social_analysis_insights.customer_questions, []);
  }
  assert.ok(!JSON.stringify([llm.calls, output]).includes('not-for-generation'));
});

test('missing normalization never starts a paid fetch; unconfigured adapter needs no network or keys', async () => {
  let calls = 0;
  const social = createSocialApiProvider({ supportedPlatforms: ['xiaohongshu'], fetchData: async () => { calls++; return {}; } });
  assert.deepEqual(await social.get_insights('xiaohongshu', '木梳'), unavailableInsights());
  assert.deepEqual(await createSocialApiProvider().get_insights('xiaohongshu', '木梳'), unavailableInsights());
  assert.equal(calls, 0);
});

test('fetch/analysis/schema failures degrade; vendor diagnostics never enter output', async () => {
  for (const options of [
    { fetchData: async () => { throw Error('private-vendor-detail'); }, normalizeData: async () => partial },
    { fetchData: async () => ({}), normalizeData: async () => { throw Error('private-vendor-detail'); } },
    { fetchData: async () => ({}), normalizeData: async () => ({ ...partial, extra: 'private-vendor-detail' }) }
  ]) {
    const llm = fixtureProvider();
    const social = createSocialApiProvider({ supportedPlatforms: ['xiaohongshu'], dataMode: 'fixture', ...options });
    const output = await runCampaign(campaignInput, { llm, social });
    assert.equal(output.socialAnalysis.available, false);
    assert.equal(llm.calls.length, 4);
    assert.deepEqual(llm.calls[0].payload.constraints.social_fields_with_observations, []);
    assert.ok(!JSON.stringify(output).includes('private-vendor-detail'));
  }
});

test('cancellation after data retrieval prevents analysis and all campaign generation', async () => {
  const controller = new AbortController(); let analyses = 0;
  const llm = fixtureProvider();
  const social = createSocialApiProvider({
    supportedPlatforms: ['xiaohongshu'],
    fetchData: async ({ signal }) => { assert.equal(signal.aborted, false); controller.abort(); return {}; },
    normalizeData: async () => { analyses++; return partial; }
  });
  await assert.rejects(runCampaign(campaignInput, { llm, social }, controller.signal), { code: 'ABORTED' });
  assert.equal(analyses, 0); assert.equal(llm.calls.length, 0);
});

test('a normalization timeout keeps generation available and shares the workflow abort signal', async () => {
  let analysisSignal;
  const llm = fixtureProvider();
  const social = createSocialApiProvider({
    supportedPlatforms: ['xiaohongshu'], dataMode: 'fixture', fetchData: async () => ({}),
    normalizeData: async (_raw, { signal }) => { analysisSignal = signal; return new Promise(() => {}); }
  });
  const output = await runCampaign(campaignInput, { llm, social, timeoutMs: 30 });
  assert.equal(analysisSignal.aborted, true);
  assert.equal(output.socialAnalysis.available, false);
  assert.equal(llm.calls.length, 4);
});

test('environment adapter injection is explicit and trial mode never calls an external callback', async () => {
  let calls = 0;
  const requestExternal = async () => { calls++; return partial; };
  const external = socialFromEnvironment({ SOCIAL_ANALYSIS_MODE: 'external_api', SOCIAL_ANALYSIS_DATA_MODE: 'fixture' }, { requestExternal });
  assert.equal((await external.get_insights('xiaohongshu', '木梳')).available, true);
  const local = socialFromEnvironment({ SOCIAL_ANALYSIS_MODE: 'trial_file' }, { requestExternal });
  assert.equal((await local.get_insights('xiaohongshu', '木梳')).available, false);
  assert.equal(calls, 1);
});
