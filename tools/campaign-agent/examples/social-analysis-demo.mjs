import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createSharedOpenAIProviders, createAnalyzedSocialProvider, runCampaign, analysisReference } from '../dist/features/agents/campaign/index.js';
import { importSocialSnapshot, approveSnapshotInput, saveAnalysisBundle, reviewAnalysisBundle, readAnalysisBundle, readSocialJson } from '../scripts/lib/social-analysis-files.mjs';
import { createResultsMemory } from '../scripts/lib/results-memory.mjs';
import { campaignInput } from './xiaohongshu/fixture-provider.mjs';
import { transport } from './social/raw/fixture-transport.mjs';

await mkdir('.local', { recursive: true, mode: 0o700 });
const directory = await mkdtemp(resolve('.local/social-analysis-demo-'));
const calls = [];
const shared = createSharedOpenAIProviders({ model: 'synthetic-demo-not-an-openai-model', mode: 'fixture',
  transport: async request => { calls.push(request.stage); return transport(request); } });
const memory = createResultsMemory(join(directory, 'memory')), summary = [];
for (const platform of ['xiaohongshu', 'douyin', 'kuaishou']) {
  const base = `examples/social/raw/${platform}`;
  const manifest = await readSocialJson(`${base}/manifest.json`);
  // Dates are a simulated demo clock, not current/live data.
  const imported = await importSocialSnapshot({ manifest, inputPath: `${base}/samples.csv`,
    selectedIds: await readSocialJson(`${base}/selection.json`), directory, now: '2026-12-29T10:00:00Z' });
  const prepared = await approveSnapshotInput(imported.batchDir, { reviewer: 'synthetic-reviewer',
    note: '合成测试：模拟人工核对，不是实际商家授权或审核。', privacyChecked: true, relevanceChecked: true }, '2026-12-29T10:01:00Z');
  const report = await shared.analyze(prepared, { reportId: `${platform}-analysis`, now: () => '2026-12-29T10:02:00Z' });
  await saveAnalysisBundle(imported.batchDir, report);
  // This simulated decision is confined to synthetic fixtures; the production functions never auto-approve.
  const reviewed = await reviewAnalysisBundle(imported.batchDir, report.reportId, { revisionId: `${platform}-review`,
    reviewer: 'synthetic-reviewer', note: '合成测试：模拟逐条证据复核。', decisions: report.response.observations.map(o => ({
      observationId: o.id, decision: 'accepted', note: '合成测试候选与合成样本对应。'
    })) }, '2026-12-29T10:03:00Z');
  const loaded = await readAnalysisBundle(imported.batchDir, reviewed.report.revisionId);
  const social = createAnalyzedSocialProvider({ report: loaded, expectedScope: manifest.scope, mode: 'fixture', now: () => '2026-12-29T11:00:00Z' });
  const before = calls.length;
  for (const version of ['A', 'B']) {
    const output = await runCampaign({ ...campaignInput, platform, variant: { version, angle: version === 'A' ? '礼盒内容' : '送礼场景' },
      tracking: { campaignId: `${platform}-${version}`, destinationUrl: 'https://example.com/comb' } }, { llm: shared.llm, social });
    const record = await memory.save(output, { analysisReport: loaded });
    summary.push({ platform, version, socialAvailable: output.socialAnalysis.available, reference: analysisReference(loaded),
      packageParts: Object.keys(output.package), approval: record.approval.status, memoryId: record.id });
  }
  if (calls.length - before !== 8) throw Error('Unexpected generation calls.');
  // No data and scope mismatch still produce the existing five-part fixture package.
  const absent = createAnalyzedSocialProvider({ report: loaded, expectedScope: { ...manifest.scope, taskId: 'other-task' }, mode: 'fixture' });
  const degraded = await runCampaign({ ...campaignInput, platform }, { llm: shared.llm, social: absent });
  if (degraded.socialAnalysis.available) throw Error('Scope mismatch was not rejected.');
}
await writeFile(join(directory, 'summary.json'), JSON.stringify({ synthetic: true, calls, results: summary }, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
console.log(JSON.stringify({ directory, synthetic: true, analysisCalls: calls.filter(x => x === 'social_analysis').length,
  campaigns: summary.length, message: 'Three platforms, shared A/B evidence, pending seller approval; no live APIs.' }));
