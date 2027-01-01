// Regression demonstration, not real platform copy or live analysis. No env/key loading.
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { runCampaign } from '../dist/features/agents/campaign/workflow.js';
import { contentFields, replyTopics } from '../dist/features/agents/campaign/campaignOutput.js';
import { pendingApproval } from '../dist/features/agents/campaign/approval.js';
import { fixtureProvider, campaignInput } from './xiaohongshu/fixture-provider.mjs';

const root = '.local/demo-independent';
await mkdir(root, { recursive: true });
const summary = [];
for (const platform of ['xiaohongshu', 'douyin', 'kuaishou']) {
  const results = [];
  for (const variant of [
    { version: 'A', angle: '先介绍木梳图案，再介绍礼盒包含物' },
    { version: 'B', angle: '先介绍礼盒包含物，再介绍木梳图案' }
  ]) {
    const llm = fixtureProvider();
    const output = await runCampaign({ ...structuredClone(campaignInput), platform, variant, outputProfile: 'complete' }, { llm });
    assert.equal(output.socialAnalysis.available, false);
    assert.equal(output.provenance.social, 'unavailable');
    assert.equal(output.mode, 'fixture');
    assert.equal(output.playbook.id, platform);
    assert.equal(output.trace.some(row => row.stage === 'social_fetch'), false);
    assert.deepEqual(llm.calls.map(call => call.stage), ['brief', 'platform_copy', 'customer_replies', 'compliance']);
    for (const field of contentFields) assert.equal(typeof output.package.platformCopy[field], 'string');
    for (const topic of replyTopics) assert.ok(Object.hasOwn(output.package.customerReplies, topic));
    assert.equal(pendingApproval().status, 'pending');
    await writeFile(`${root}/${platform}-${variant.version}.json`, JSON.stringify(output, null, 2) + '\n');
    results.push(output);
    summary.push({ platform, variant: variant.version, socialAvailable: false, generation: 'fixture', compliance: output.package.compliance.outcome });
  }
  assert.notEqual(results[0].package.tracking.url, results[1].package.tracking.url);
}
await writeFile(`${root}/summary.json`, JSON.stringify(summary, null, 2) + '\n');
console.log('Verified three platforms × A/B without social API. Six fixture packages in .local/demo-independent/.');
console.log('Fixture replies are incomplete and require merchant information before approval; this proves workflow wiring, not real generation or approval.');
