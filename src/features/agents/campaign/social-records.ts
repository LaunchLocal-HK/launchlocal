import type { JsonSchema } from './types.js';
import { assertSchema } from './schema-validation.js';
import { AgentError } from './errors.js';

export const socialPlatforms = ['xiaohongshu', 'douyin', 'kuaishou'] as const;
export type SocialPlatform = typeof socialPlatforms[number];
export type Permission = 'allowed' | 'denied' | 'unknown';
export type SocialManifest = {
  version: '1'; batchId: string; platform: SocialPlatform;
  scope: { tenantId: string; taskId: string; category: string; productStory: string };
  source: string; sourceUrl: string; license: string; permissionEvidence: string;
  sourceType: 'merchant_export' | 'authorized_sample' | 'research_dataset' | 'synthetic_fixture';
  capturedAt: string; dataWindow: { start: string; end: string }; usableUntil: string;
  permissions: { storage: Permission; localAnalysis: Permission; externalLlm: Permission; derivedDisplay: Permission };
};
export type SocialRecord = {
  sourceId: string; platform: SocialPlatform; kind: 'post' | 'comment'; parentId: string;
  category: string; authorRole: 'merchant' | 'consumer' | 'unknown';
  title: string; text: string; publishedAt: string;
};
export type EvidenceRecord = Omit<SocialRecord, 'sourceId' | 'parentId'> & { evidenceId: string };
export type InputReview = { status: 'pending' | 'approved'; reviewer: string; note: string; reviewedAt: string };
export type PreparedSocialBatch = {
  version: '1'; manifest: SocialManifest; importedAt: string;
  evidence: EvidenceRecord[]; evidenceMap: { evidenceId: string; sourceId: string }[];
  stats: { input: number; duplicates: number; excluded: number; empty: number; included: number };
  inputReview: InputReview;
};

// Shared schema helpers use only the existing validator's supported subset.
export const s = (maxLength = 2000, minLength = 0): JsonSchema => ({ type: 'string', minLength, maxLength });
export const one = (values: readonly string[]): JsonSchema => ({ type: 'string', enum: values });
export const obj = (properties: Record<string, JsonSchema>): JsonSchema => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
export const arr = (items: JsonSchema, maxItems = 120): JsonSchema => ({ type: 'array', items, maxItems });
const identifier = s(64, 1), time = s(40), permission = one(['allowed', 'denied', 'unknown']);
export const socialManifestSchema = obj({
  version: one(['1']), batchId: identifier, platform: one(socialPlatforms),
  scope: obj({ tenantId: identifier, taskId: identifier, category: s(100, 1), productStory: s(16000, 1) }),
  source: s(500, 1), sourceUrl: s(2000), license: s(1000, 1), permissionEvidence: s(2000),
  sourceType: one(['merchant_export', 'authorized_sample', 'research_dataset', 'synthetic_fixture']),
  capturedAt: time, dataWindow: obj({ start: time, end: time }), usableUntil: time,
  permissions: obj({ storage: permission, localAnalysis: permission, externalLlm: permission, derivedDisplay: permission })
});
const contentProperties = {
  platform: one(socialPlatforms), kind: one(['post', 'comment']), category: s(100, 1),
  authorRole: one(['merchant', 'consumer', 'unknown']), title: s(2000), text: s(8000), publishedAt: time
};
export const socialRecordSchema = obj({ sourceId: identifier, parentId: s(64), ...contentProperties });
export const preparedSocialSchema = obj({
  version: one(['1']), manifest: socialManifestSchema, importedAt: time,
  evidence: arr(obj({ evidenceId: s(100, 1), ...contentProperties })),
  evidenceMap: arr(obj({ evidenceId: s(100, 1), sourceId: identifier })),
  stats: obj(Object.fromEntries(['input', 'duplicates', 'excluded', 'empty', 'included'].map(key => [key, { type: 'integer', minimum: 0, maximum: 500 }]))),
  inputReview: obj({ status: one(['pending', 'approved']), reviewer: s(100), note: s(2000), reviewedAt: time })
});
export function socialFail(code = 'INVALID_SOCIAL_BATCH'): never {
  throw new AgentError(code, 'Social analysis data or review is invalid; no raw content is included in this error.');
}
export function checkId(value: string): void { if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(value)) socialFail(); }
export function timestamp(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) socialFail();
  if (Number(value.slice(11, 13)) > 23 || Number(value.slice(14, 16)) > 59 || Number(value.slice(17, 19)) > 59) socialFail();
  const n = Date.parse(value);
  const day = value.slice(0, 10);
  if (!Number.isFinite(n) || new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day) socialFail();
  return n;
}
export function readSocialManifest(raw: unknown): SocialManifest {
  assertSchema(raw, socialManifestSchema);
  const m = structuredClone(raw) as SocialManifest;
  for (const id of [m.batchId, m.scope.tenantId, m.scope.taskId]) checkId(id);
  if (![m.scope.category, m.scope.productStory, m.source, m.license].every(x => x.trim())) socialFail();
  if (m.sourceUrl) {
    const url = new URL(m.sourceUrl);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) socialFail();
  }
  if (timestamp(m.usableUntil) < timestamp(m.capturedAt)) socialFail();
  if (Boolean(m.dataWindow.start) !== Boolean(m.dataWindow.end)) socialFail();
  if (m.dataWindow.start && (timestamp(m.dataWindow.start) > timestamp(m.dataWindow.end) || timestamp(m.dataWindow.end) > timestamp(m.capturedAt))) socialFail();
  if (Object.values(m.permissions).includes('allowed') && !m.permissionEvidence.trim()) socialFail('PERMISSION_EVIDENCE_REQUIRED');
  return m;
}

/** Best-effort redaction only; input review is still required before external processing. */
export function sanitizeSocialText(text: string): string {
  return text.normalize('NFKC').replace(/<[^>]*>/g, ' ')
    .replace(/https?:\/\/[^\s<>]+/gi, '[link]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/(?:\+?\d[\d ()-]{6,}\d)/g, '[number]')
    .replace(/@[\p{L}\p{N}_-]+/gu, '[mention]')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/[ \t]+/g, ' ').trim();
}

/** Selection IDs are supplied by the operator; no inferred category/identity is invented. */
export function prepareSocialBatch(rawManifest: unknown, rawRecords: unknown, selectedIds: string[], importedAt = new Date().toISOString()): PreparedSocialBatch {
  const manifest = readSocialManifest(rawManifest);
  if (manifest.permissions.storage !== 'allowed' || manifest.permissions.localAnalysis !== 'allowed') socialFail('SOCIAL_PERMISSION_REQUIRED');
  assertSchema(rawRecords, arr(socialRecordSchema, 500));
  const records = structuredClone(rawRecords) as SocialRecord[];
  if (!Array.isArray(selectedIds) || selectedIds.some(id => typeof id !== 'string') || new Set(selectedIds).size !== selectedIds.length) socialFail();
  const unique = new Map<string, SocialRecord>(); let duplicates = 0;
  for (const record of records) {
    checkId(record.sourceId);
    if (record.parentId) checkId(record.parentId);
    if (record.platform !== manifest.platform) socialFail('SOCIAL_PLATFORM_MISMATCH');
    if (record.publishedAt) {
      const date = timestamp(record.publishedAt);
      if (date > timestamp(manifest.capturedAt) || manifest.dataWindow.start && (date < timestamp(manifest.dataWindow.start) || date > timestamp(manifest.dataWindow.end))) socialFail('SOCIAL_DATE_MISMATCH');
    }
    const previous = unique.get(record.sourceId);
    if (previous && JSON.stringify(previous) !== JSON.stringify(record)) socialFail('CONFLICTING_SOURCE_ID');
    if (previous) duplicates++; else unique.set(record.sourceId, record);
  }
  if (selectedIds.some(id => !unique.has(id))) socialFail('UNKNOWN_SELECTION_ID');
  const evidence: EvidenceRecord[] = [], evidenceMap: PreparedSocialBatch['evidenceMap'] = [];
  let empty = 0;
  for (const id of [...selectedIds].sort()) {
    const record = unique.get(id)!;
    if (record.category !== manifest.scope.category) socialFail('SOCIAL_SCOPE_MISMATCH');
    const title = sanitizeSocialText(record.title), text = sanitizeSocialText(record.text);
    if (!title && !text) { empty++; continue; }
    const evidenceId = `${manifest.batchId}:e${String(evidence.length + 1).padStart(4, '0')}`;
    const { sourceId, parentId: _parent, ...content } = record;
    evidence.push({ ...content, title, text, evidenceId }); evidenceMap.push({ evidenceId, sourceId });
  }
  return readPreparedSocialBatch({ version: '1', manifest, importedAt, evidence, evidenceMap,
    stats: { input: records.length, duplicates, excluded: unique.size - selectedIds.length, empty, included: evidence.length },
    inputReview: { status: 'pending', reviewer: '', note: '', reviewedAt: '' }
  });
}

export function readPreparedSocialBatch(raw: unknown): PreparedSocialBatch {
  assertSchema(raw, preparedSocialSchema);
  const p = structuredClone(raw) as PreparedSocialBatch;
  p.manifest = readSocialManifest(p.manifest);
  if (timestamp(p.importedAt) < timestamp(p.manifest.capturedAt)) socialFail();
  if (p.manifest.permissions.storage !== 'allowed' || p.manifest.permissions.localAnalysis !== 'allowed') socialFail('SOCIAL_PERMISSION_REQUIRED');
  if (p.evidence.length !== p.evidenceMap.length || p.stats.included !== p.evidence.length
    || p.stats.input !== p.stats.duplicates + p.stats.excluded + p.stats.empty + p.stats.included) socialFail();
  const ids = new Set<string>(), sources = new Set<string>();
  for (let i = 0; i < p.evidence.length; i++) {
    const e = p.evidence[i], map = p.evidenceMap[i];
    if (e.evidenceId !== `${p.manifest.batchId}:e${String(i + 1).padStart(4, '0')}` || e.evidenceId !== map.evidenceId
      || ids.has(e.evidenceId) || sources.has(map.sourceId) || e.platform !== p.manifest.platform || e.category !== p.manifest.scope.category
      || !`${e.title}${e.text}`.trim()) socialFail();
    checkId(map.sourceId); ids.add(e.evidenceId); sources.add(map.sourceId);
    if (e.publishedAt) {
      const d = timestamp(e.publishedAt), m = p.manifest;
      if (d > timestamp(m.capturedAt) || m.dataWindow.start && (d < timestamp(m.dataWindow.start) || d > timestamp(m.dataWindow.end))) socialFail();
    }
  }
  if (p.evidence.reduce((n, e) => n + e.text.length + e.title.length, 0) > 100000) socialFail('ANALYSIS_INPUT_TOO_LARGE');
  const r = p.inputReview;
  if (r.status === 'approved') {
    if (!r.reviewer.trim() || !r.note.trim() || timestamp(r.reviewedAt) < timestamp(p.importedAt)) socialFail();
  } else if (r.reviewer || r.note || r.reviewedAt) socialFail();
  return p;
}

export function reviewSocialInput(raw: unknown, review: { reviewer: string; note: string; privacyChecked: boolean; relevanceChecked: boolean }, now = new Date().toISOString()): PreparedSocialBatch {
  const p = readPreparedSocialBatch(raw);
  if (p.inputReview.status !== 'pending' || review.privacyChecked !== true || review.relevanceChecked !== true) socialFail('INPUT_REVIEW_REQUIRED');
  p.inputReview = { status: 'approved', reviewer: review.reviewer, note: review.note, reviewedAt: now };
  return readPreparedSocialBatch(p);
}
