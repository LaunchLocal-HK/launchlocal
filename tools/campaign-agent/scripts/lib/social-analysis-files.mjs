// Local single-process Demo storage only; production needs authenticated tenant-bound storage.
import { mkdir, open, writeFile, readFile } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { parseCsv } from './social-files.mjs';
import { prepareSocialBatch, readSocialManifest, readPreparedSocialBatch, reviewSocialInput,
  readAnalysisReport, reviewSocialAnalysis, insightsFromAnalysis } from '../../dist/features/agents/campaign/index.js';

const MAX_BYTES = 2 * 1024 * 1024;
const digest = text => createHash('sha256').update(text).digest('hex');
const json = value => JSON.stringify(value, null, 2) + '\n';
const safeId = value => { if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(value)) throw Error('Invalid storage identifier.'); return value; };
async function readBounded(path) {
  const handle = await open(path, 'r');
  try {
    const info = await handle.stat();
    if (!info.isFile() || info.size > MAX_BYTES) throw Error('Expected a file of at most 2 MiB.');
    const buffer = Buffer.alloc(MAX_BYTES + 1); let total = 0;
    while (total < buffer.length) {
      const { bytesRead } = await handle.read(buffer, total, buffer.length - total, null);
      if (!bytesRead) break; total += bytesRead;
    }
    if (total > MAX_BYTES) throw Error('File exceeded the size limit.');
    return buffer.subarray(0, total);
  } finally { await handle.close(); }
}
export async function readSocialJson(path) { return JSON.parse((await readBounded(path)).toString('utf8').replace(/^\uFEFF/, '')); }
async function writeNew(path, value) { await writeFile(path, json(value), { flag: 'wx', mode: 0o600 }); }

export function normalizeSocialRecords(text, format) {
  const clean = text.replace(/^\uFEFF/, ''); let rows;
  if (format === '.json') rows = JSON.parse(clean);
  else if (format === '.jsonl') rows = clean.split(/\r?\n/).filter(line => line.trim()).map(line => JSON.parse(line));
  else if (format === '.csv') {
    const [headers, ...values] = parseCsv(clean);
    if (!headers || new Set(headers).size !== headers.length || ['sourceId', 'platform', 'kind', 'category', 'authorRole'].some(k => !headers.includes(k))) throw Error('Invalid raw CSV headers.');
    rows = values.map(row => {
      if (row.length !== headers.length) throw Error('Inconsistent raw CSV row.');
      return Object.fromEntries(headers.map((key, i) => [key, row[i]]));
    });
  } else throw Error('Use JSON, JSONL or CSV.');
  if (!Array.isArray(rows) || rows.length > 500) throw Error('Expected at most 500 raw records per batch.');
  const keys = ['sourceId', 'platform', 'kind', 'parentId', 'category', 'authorRole', 'title', 'text', 'publishedAt'];
  const ignoredColumns = new Set();
  const records = rows.map(row => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw Error('Expected record objects.');
    for (const key of Object.keys(row)) if (!keys.includes(key)) ignoredColumns.add(key);
    return Object.fromEntries(keys.map(key => [key, row[key] ?? '']));
  });
  // Column names stay local; no raw personal values enter the prepared batch.
  return { records, ignoredColumns: [...ignoredColumns].sort() };
}

export async function importSocialSnapshot({ inputPath, manifest, selectedIds, directory, now = new Date().toISOString() }) {
  const m = readSocialManifest(manifest);
  if (m.permissions.storage !== 'allowed' || m.permissions.localAnalysis !== 'allowed') throw Error('Storage and analysis permissions are required.');
  const raw = await readBounded(inputPath), format = extname(inputPath).toLowerCase();
  const { records, ignoredColumns } = normalizeSocialRecords(raw.toString('utf8'), format);
  const prepared = prepareSocialBatch(m, records, selectedIds, now);
  const root = resolve(directory), platformDir = join(root, m.platform);
  await mkdir(platformDir, { recursive: true, mode: 0o700 });
  const batchDir = join(platformDir, safeId(m.batchId));
  await mkdir(batchDir, { mode: 0o700 }); // EEXIST prevents overwriting a snapshot, even across processes.
  await writeFile(join(batchDir, `raw${format}`), raw, { flag: 'wx', mode: 0o600 });
  await writeNew(join(batchDir, 'manifest.json'), m);
  await writeNew(join(batchDir, 'prepared.json'), prepared);
  await writeNew(join(batchDir, 'snapshot.json'), { version: '1', format, batchId: m.batchId, platform: m.platform, importedAt: now,
    rawSha256: digest(raw), manifestSha256: digest(json(m)), preparedSha256: digest(json(prepared)), ignoredColumns });
  // snapshot.json is the completion marker; interrupted imports cannot be loaded as valid snapshots.
  return { batchDir, prepared };
}

async function readSnapshot(batchDir) {
  const root = resolve(batchDir), meta = await readSocialJson(join(root, 'snapshot.json'));
  if (meta.version !== '1' || !['.json', '.jsonl', '.csv'].includes(meta.format)) throw Error('Invalid snapshot metadata.');
  const raw = await readBounded(join(root, `raw${meta.format}`));
  const manifestBytes = await readBounded(join(root, 'manifest.json')), preparedBytes = await readBounded(join(root, 'prepared.json'));
  if (digest(raw) !== meta.rawSha256 || digest(manifestBytes) !== meta.manifestSha256 || digest(preparedBytes) !== meta.preparedSha256) throw Error('Snapshot integrity check failed.');
  const manifest = readSocialManifest(JSON.parse(manifestBytes.toString('utf8')));
  const prepared = readPreparedSocialBatch(JSON.parse(preparedBytes.toString('utf8')));
  if (!isDeepStrictEqual(manifest, prepared.manifest) || manifest.batchId !== meta.batchId || manifest.platform !== meta.platform || prepared.importedAt !== meta.importedAt) throw Error('Snapshot binding failed.');
  return prepared;
}
export async function readPreparedSnapshot(batchDir) {
  const original = await readSnapshot(batchDir);
  let reviewed;
  try { reviewed = await readSocialJson(join(batchDir, 'input-reviewed.json')); }
  catch (error) { if (error.code === 'ENOENT') return original; throw error; }
  const value = readPreparedSocialBatch(reviewed);
  if (value.inputReview.status !== 'approved' || !isDeepStrictEqual({ ...value, inputReview: original.inputReview }, original)) throw Error('Input review changed snapshot content.');
  return value;
}
export async function approveSnapshotInput(batchDir, review, now) {
  const prepared = reviewSocialInput(await readPreparedSnapshot(batchDir), review, now);
  await writeNew(join(batchDir, 'input-reviewed.json'), prepared);
  return prepared;
}

export async function saveAnalysisBundle(batchDir, report) {
  const r = readAnalysisReport(report), prepared = await readPreparedSnapshot(batchDir);
  if (!isDeepStrictEqual(prepared, r.prepared)) throw Error('Report does not match this prepared snapshot.');
  if (r.review.status !== 'pending') {
    const base = await readAnalysisBundle(batchDir, r.reportId);
    if (!isDeepStrictEqual({ ...r, revisionId: base.reportId, review: base.review }, base)) throw Error('Review changed analysis content.');
  }
  const root = join(resolve(batchDir), 'reports'); await mkdir(root, { recursive: true, mode: 0o700 });
  const target = join(root, safeId(r.revisionId)); await mkdir(target, { mode: 0o700 });
  const insights = insightsFromAnalysis(r);
  await writeNew(join(target, 'analysis-report.json'), r);
  await writeNew(join(target, 'insights.json'), { platform: r.prepared.manifest.platform, insights });
  await writeNew(join(target, 'manifest.json'), r.prepared.manifest);
  await writeNew(join(target, 'bundle.json'), { version: '1', revisionId: r.revisionId,
    reportSha256: digest(json(r)), insightsSha256: digest(json({ platform: r.prepared.manifest.platform, insights })), manifestSha256: digest(json(r.prepared.manifest)) });
  return target;
}
export async function readAnalysisBundle(batchDir, revisionId) {
  const root = join(resolve(batchDir), 'reports', safeId(revisionId)), marker = await readSocialJson(join(root, 'bundle.json'));
  if (marker.version !== '1' || marker.revisionId !== revisionId) throw Error('Invalid analysis bundle.');
  const reportBytes = await readBounded(join(root, 'analysis-report.json')), insightsBytes = await readBounded(join(root, 'insights.json')), manifestBytes = await readBounded(join(root, 'manifest.json'));
  if (digest(reportBytes) !== marker.reportSha256 || digest(insightsBytes) !== marker.insightsSha256 || digest(manifestBytes) !== marker.manifestSha256) throw Error('Analysis bundle integrity check failed.');
  const report = readAnalysisReport(JSON.parse(reportBytes.toString('utf8')));
  if (report.revisionId !== revisionId || !isDeepStrictEqual(report.prepared, await readPreparedSnapshot(batchDir))
    || !isDeepStrictEqual(JSON.parse(manifestBytes.toString('utf8')), report.prepared.manifest)
    || !isDeepStrictEqual(JSON.parse(insightsBytes.toString('utf8')), { platform: report.prepared.manifest.platform, insights: insightsFromAnalysis(report) })) throw Error('Analysis bundle binding failed.');
  return report;
}
export async function reviewAnalysisBundle(batchDir, reportId, decision, now) {
  const report = reviewSocialAnalysis(await readAnalysisBundle(batchDir, reportId), decision, now);
  const directory = await saveAnalysisBundle(batchDir, report);
  return { report, directory };
}
