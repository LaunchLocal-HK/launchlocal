import { sampleQuality } from '../dist/features/agents/campaign/sample-quality.js';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { createSharedOpenAIProviders } from '../dist/features/agents/campaign/index.js';
import { readSocialJson, importSocialSnapshot, approveSnapshotInput, readPreparedSnapshot,
  saveAnalysisBundle, reviewAnalysisBundle } from './lib/social-analysis-files.mjs';

// Explicit trusted local adapter module only. No module path is taken from imported data.
async function main(args) {
  const [command, ...rest] = args;
  if (command === 'import' && rest.length === 4) {
    const [manifestPath, inputPath, selectionPath, directory] = rest;
    const result = await importSocialSnapshot({ manifest: await readSocialJson(manifestPath), inputPath,
      selectedIds: await readSocialJson(selectionPath), directory });
    console.log(JSON.stringify({ batchDir: result.batchDir, stats: result.prepared.stats, quality: sampleQuality(result.prepared), inputReview: 'pending' }));
  } else if (command === 'review-input' && rest.length === 2) {
    const result = await approveSnapshotInput(rest[0], await readSocialJson(rest[1]));
    console.log(JSON.stringify({ batchId: result.manifest.batchId, inputReview: result.inputReview.status }));
  } else if (command === 'analyze' && (rest.length === 2 || rest.length === 3)) {
    const [batchDir, model, adapterPath] = rest;
    const adapter = adapterPath ? await import(pathToFileURL(resolve(adapterPath)).href) : {};
    if (adapterPath && typeof adapter.transport !== 'function') throw Error('Trusted adapter must export transport.');
    if (adapter.mode !== undefined && !['fixture', 'live'].includes(adapter.mode)) throw Error('Invalid adapter mode.');
    const shared = createSharedOpenAIProviders({ model, transport: adapter.transport, mode: adapter.mode ?? 'live' });
    const controller = new AbortController(); const cancel = () => controller.abort();
    process.once('SIGINT', cancel); process.once('SIGTERM', cancel);
    try {
      const report = await shared.analyze(await readPreparedSnapshot(batchDir), { reportId: randomUUID(), signal: controller.signal });
      const directory = await saveAnalysisBundle(batchDir, report);
      console.log(JSON.stringify({ directory, reportId: report.reportId, status: report.status, error: report.error, review: report.review.status }));
      if (report.status !== 'ready') process.exitCode = 2;
    } finally { process.removeListener('SIGINT', cancel); process.removeListener('SIGTERM', cancel); }
  } else if (command === 'review-result' && rest.length === 3) {
    const decision = await readSocialJson(rest[2]);
    const { report, directory } = await reviewAnalysisBundle(rest[0], rest[1], { ...decision, revisionId: randomUUID() });
    console.log(JSON.stringify({ directory, revisionId: report.revisionId, review: report.review.status }));
  } else {
    throw Error('Usage: social-analysis.mjs import <manifest.json> <raw.json|jsonl|csv> <selection.json> <output-dir> | review-input <batch-dir> <review.json> | analyze <batch-dir> <model> [trusted-adapter.mjs] | review-result <batch-dir> <report-id> <decisions.json>');
  }
}
main(process.argv.slice(2)).catch(error => {
  // Imported text, adapter exceptions and credentials never appear in CLI errors.
  const safe = ['ABORTED', 'INVALID_SCHEMA', 'SOCIAL_PERMISSION_REQUIRED', 'SOCIAL_PLATFORM_MISMATCH', 'SOCIAL_SCOPE_MISMATCH', 'EEXIST'];
  console.error(JSON.stringify({ error: safe.includes(error.code) ? error.code : 'SOCIAL_COMMAND_FAILED',
    message: 'Check arguments, local input/review files and permissions. No existing results were overwritten.' }));
  process.exitCode = error.code === 'ABORTED' ? 130 : 1;
});
