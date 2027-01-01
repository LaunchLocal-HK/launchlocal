import test from 'node:test';
import assert from 'node:assert/strict';
import { runCampaign } from '../dist/features/agents/campaign/workflow.js';
import { buildTracking } from '../dist/features/agents/campaign/tracking.js';
import { buildReport } from './fixtures/mark-report.reference.ts';
import { fixtureProvider, campaignInput } from '../examples/xiaohongshu/fixture-provider.mjs';

const campaignId = 'demo-COMB-XHS-tracking-test';
const versions = ['A', 'B'];
function assets(version) {
  const uniqueUrl = `https://example.invalid/c/${encodeURIComponent(campaignId)}/${version}`;
  return { uniqueUrl, qrCode: uniqueUrl, promoCode: `${campaignId}-${version}`, dmKeyword: `${campaignId}-咨询${version}` };
}
function projection(output) {
  const { uniqueUrl, qrCode, promoCode, dmKeyword } = output.package.tracking;
  return { caption: output.caption, trackingAssets: { uniqueUrl, qrCode, promoCode, dmKeyword } };
}
const payload = {
  mock: true, status: 'done',
  results: versions.map(version => ({
    campaignId, version, channel: 'XHS', market: 'CN_MAINLAND', qualifiedEnquiries: 0,
    codeAttributedSales: 0, prepTimeMinutes: 1, nativeNaturalnessScore: null,
    estimatedROI: null, lastUpdated: '2026-12-28T00:00:00Z'
  }))
};
async function draft(outputProfile) {
  return {
    campaignId, input: { channel: 'XHS', targetMarket: 'CN_MAINLAND' }, intent: '测试',
    variants: await Promise.all(versions.map(async version => ({
      version, output: projection(await runCampaign({
        ...campaignInput, outputProfile,
        variant: { version, angle: version === 'A' ? '介绍图案' : '介绍包含物' },
        tracking: { campaignId, destinationUrl: assets(version).uniqueUrl, assets: assets(version) }
      }, { llm: fixtureProvider(), llmJudge: false }))
    })))
  };
}

test('legacy and complete outputs satisfy Mark PR10 reference without changing its validator', async () => {
  for (const profile of ['legacy', 'complete']) {
    const generated = await draft(profile);
    const report = buildReport(generated, { ...payload, results: [...payload.results].reverse() });
    assert.deepEqual(report.rows.map(row => row.version), versions);
    for (const row of report.rows) {
      assert.deepEqual(row.assets, assets(row.version));
      assert.equal(row.ratio, null);
    }
    const swapped = structuredClone(generated);
    swapped.variants[0].output.trackingAssets = swapped.variants[1].output.trackingAssets;
    assert.throws(() => buildReport(swapped, payload), /Invalid demo attribution/);
    const wrongCampaign = structuredClone(payload); wrongCampaign.results[0].campaignId = 'another-run';
    assert.throws(() => buildReport(generated, wrongCampaign), /Invalid demo attribution/);
  }
});

test('assigned assets retain exact strings; UTM information is kept only in its separate derivative', () => {
  const assigned = assets('A');
  const tracking = buildTracking('xiaohongshu', {
    campaignId, destinationUrl: `${assigned.uniqueUrl}?source=merchant#details`, codePrefix: 'IGNORED', assets: assigned
  }, 'A');
  for (const key of Object.keys(assigned)) assert.equal(tracking[key], assigned[key]);
  assert.equal(tracking.url, assigned.uniqueUrl);
  assert.notEqual(tracking.utmUrl, tracking.url);
  const utm = new URL(tracking.utmUrl);
  assert.equal(utm.searchParams.get('utm_content'), 'A');
  assert.equal(utm.searchParams.get('utm_campaign'), campaignId);
  assert.equal(utm.searchParams.get('source'), 'merchant');
  assert.equal(utm.hash, '#details');
});

test('existing PR12 per-version run IDs do not alter the upstream website campaign or assets', () => {
  for (const version of versions) {
    const upstream = assets(version);
    const tracking = buildTracking('xiaohongshu', {
      campaignId: `${campaignId}-${version}`, destinationUrl: upstream.uniqueUrl, assets: upstream
    });
    // Matches PR12's existing outgoing URL/QR mapping; other fields are kept from its seed.
    const mapped = { ...upstream, uniqueUrl: tracking.url, qrCode: tracking.url };
    assert.deepEqual(mapped, upstream);
    assert.equal(tracking.promoCode, `${campaignId}-${version}`);
  }
});

test('bad or partial assigned assets are rejected before model calls, not silently regenerated', async () => {
  for (const patch of [
    { uniqueUrl: 'http://example.com', qrCode: 'http://example.com' },
    { uniqueUrl: 'https://user:pass@example.com', qrCode: 'https://user:pass@example.com' },
    { qrCode: assets('B').uniqueUrl }, { promoCode: ' ' }, { dmKeyword: '' }
  ]) {
    const llm = fixtureProvider();
    await assert.rejects(runCampaign({ ...campaignInput, tracking: {
      campaignId, destinationUrl: assets('A').uniqueUrl, assets: { ...assets('A'), ...patch }
    } }, { llm }));
    assert.equal(llm.calls.length, 0);
  }
  const llm = fixtureProvider();
  await assert.rejects(runCampaign({ ...campaignInput, tracking: {
    campaignId, destinationUrl: assets('A').uniqueUrl, assets: { uniqueUrl: assets('A').uniqueUrl }
  } }, { llm }));
  assert.equal(llm.calls.length, 0);
});

test('providers do not receive assigned tracking assets and cannot mutate their snapshot', async () => {
  const input = { ...structuredClone(campaignInput), tracking: {
    campaignId, destinationUrl: assets('A').uniqueUrl, assets: assets('A')
  } };
  const llm = fixtureProvider(); const complete = llm.complete.bind(llm);
  llm.complete = request => {
    assert.equal(request.payload.input.tracking, undefined);
    input.tracking.assets.dmKeyword = 'mutated';
    return complete(request);
  };
  const output = await runCampaign(input, { llm });
  assert.equal(output.package.tracking.dmKeyword, assets('A').dmKeyword);
});

test('standalone generation stays unchanged and missing configuration has no UTM derivative', () => {
  const output = buildTracking('xiaohongshu', { campaignId, destinationUrl: 'https://example.com/product' }, 'A');
  assert.equal(output.utmUrl, output.url);
  assert.equal(output.dmKeyword, `咨询-${campaignId}-A`);
  assert.equal(buildTracking('xiaohongshu').utmUrl, '');
});
