import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { readAnalysisReport, analysisReference, insightsFromAnalysis } from '../../dist/features/agents/campaign/index.js';
import { assertSchema, campaignOutputSchema } from '../../dist/features/agents/campaign/schemas.js';
import { pendingApproval, decideApproval } from '../../dist/features/agents/campaign/approval.js';

// Local, single-process Demo storage. Not a production database or authenticated approval endpoint.
export function createResultsMemory(directory) {
  const root = resolve(directory);
  let pending = Promise.resolve();
  const serial = action => { const next = pending.then(action); pending = next.catch(() => {}); return next; };
  const pathFor = id => {
    if (!/^[a-f0-9-]{36}$/.test(id)) throw Error('Invalid memory ID.');
    return join(root, `${id}.json`);
  };
  return {
    save(output, { analysisReport } = {}) {
      // Persist a whitelist-validated result; never serialize adapter config/env/credentials.
      assertSchema(output, campaignOutputSchema);
      const snapshot = structuredClone(output);
      let reference = null;
      if (analysisReport !== undefined) {
        const report = readAnalysisReport(analysisReport);
        if (report.prepared.manifest.platform !== snapshot.platform) throw Error('Analysis platform does not match campaign.');
        if (snapshot.socialAnalysis.available && (!isDeepStrictEqual(snapshot.socialAnalysis.insights, insightsFromAnalysis(report))
          || snapshot.provenance.social !== report.mode)) throw Error('Analysis result does not match campaign evidence.');
        reference = { ...analysisReference(report), used: snapshot.socialAnalysis.available, analysisMode: report.mode,
          reviewStatus: report.review.status, model: report.model };
      }
      return serial(async () => {
        await mkdir(root, { recursive: true, mode: 0o700 });
        const id = randomUUID();
        const record = {
          id, time: new Date().toISOString(), platform: snapshot.platform, playbook_version: snapshot.playbook.version,
          analysis_source: snapshot.socialAnalysis.insights?.source || snapshot.socialAnalysis.sources.map(source => source.url).join(', '),
          analysis_reference: reference,
          generation_result: snapshot, checks: snapshot.package.compliance, approval: pendingApproval()
        };
        await writeFile(pathFor(id), JSON.stringify(record, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
        return record;
      });
    },
    async read(id) { await pending; return JSON.parse(await readFile(pathFor(id), 'utf8')); },
    decide(id, decision, note) {
      return serial(async () => {
        const path = pathFor(id);
        const record = JSON.parse(await readFile(path, 'utf8'));
        if (record.approval.status !== 'pending') throw Error('A decision is already recorded; create a new run for revised content.');
        assertSchema(record.generation_result, campaignOutputSchema);
        record.approval = decideApproval(record.generation_result, decision, note);
        const temp = `${path}.${randomUUID()}.tmp`;
        await writeFile(temp, JSON.stringify(record, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
        await rename(temp, path);
        return record;
      });
    }
  };
}
