// Orchestration example only. The website runtime may own this loop instead.
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { runCampaign } from '../dist/features/agents/campaign/workflow.js';
import { fixtureProvider, campaignInput } from './xiaohongshu/fixture-provider.mjs';

const variants = [
  { version: 'A', angle: '先介绍实木梳和石榴花图案，再说明礼盒包含物' },
  { version: 'B', angle: '先说明礼盒包含梳子、礼盒和寓意卡，再介绍图案' },
];
const base = { ...campaignInput, outputProfile: 'complete' };
// Stand-in for assets already allocated by the team's current Mock Runtime.
// The Agent itself does not infer this website-specific format.
function assignedAssets(version) {
  const id = base.tracking.campaignId;
  const uniqueUrl = `https://example.invalid/c/${encodeURIComponent(id)}/${version}`;
  return { uniqueUrl, qrCode: uniqueUrl, promoCode: `${id}-${version}`, dmKeyword: `${id}-咨询${version}` };
}
const results = await Promise.all(variants.map(variant => runCampaign(
  { ...structuredClone(base), variant, tracking: {
    campaignId: base.tracking.campaignId,
    destinationUrl: assignedAssets(variant.version).uniqueUrl,
    assets: assignedAssets(variant.version)
  } }, { llm: fixtureProvider(), llmJudge: false }
)));
assert.equal(results[0].package.tracking.campaignId, results[1].package.tracking.campaignId);
assert.notEqual(results[0].package.tracking.url, results[1].package.tracking.url);
assert.notEqual(results[0].package.tracking.promoCode, results[1].package.tracking.promoCode);
for (const result of results) {
  const expected = assignedAssets(result.variant.version);
  for (const key of Object.keys(expected)) assert.equal(result.package.tracking[key], expected[key]);
  assert.equal(result.package.tracking.url, expected.uniqueUrl);
  assert.equal(new URL(result.package.tracking.utmUrl).searchParams.get('utm_content'), result.variant.version);
}
await mkdir('.local/demo-ab', { recursive: true });
for (const result of results) await writeFile(`.local/demo-ab/${result.variant.version}.json`, JSON.stringify(result, null, 2) + '\n');
console.log('Wrote .local/demo-ab/A.json and B.json. Preserved team Mock assets; UTM derivatives saved separately. Fixture only; missing merchant facts remain blocked.');
