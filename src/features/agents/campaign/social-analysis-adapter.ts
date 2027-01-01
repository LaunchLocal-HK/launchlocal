import { createSocialAnalysisProvider, readInsights, unavailableInsights, type InsightsProvider, type SocialInsights } from './insights.js';
import { readAnalysisReport, type AnalysisReport } from './social-analysis.js';
import { timestamp, type SocialManifest } from './social-records.js';

export type AnalysisReference = { batchId: string; reportId: string; revisionId: string; platform: string; source: string };
export function analysisReference(raw: unknown): AnalysisReference {
  const r = readAnalysisReport(raw), m = r.prepared.manifest;
  return { batchId: m.batchId, reportId: r.reportId, revisionId: r.revisionId, platform: m.platform,
    source: `social-analysis:${m.batchId}/${r.reportId}/${r.revisionId}; window=${m.dataWindow.start || 'unknown'}..${m.dataWindow.end || 'unknown'}; sample-only` };
}

/** Deterministic projection, never trusts a separately stored insights.json. */
export function insightsFromAnalysis(raw: unknown): SocialInsights {
  const r = readAnalysisReport(raw), m = r.prepared.manifest;
  if (r.status !== 'ready' || r.review.status !== 'approved' || m.permissions.derivedDisplay !== 'allowed') return unavailableInsights();
  const accepted = new Set(r.review.decisions.filter(d => d.decision === 'accepted').map(d => d.observationId));
  const result = { ...unavailableInsights(), source: analysisReference(r).source, captured_at: m.capturedAt, confidence: 'low' as const };
  for (const observation of r.response.observations) {
    if (accepted.has(observation.id)) result[observation.field].push(`[样本观察，非全平台结论；数据窗口 ${m.dataWindow.start || '未知'} 至 ${m.dataWindow.end || '未知'}] ${observation.text}`);
  }
  result.available = result.hooks.length + result.tone.length + result.customer_questions.length > 0;
  return readInsights(result);
}

/** Scope comes from a trusted Runtime selection, not from a model or an arbitrary browser parameter. */
export function createAnalyzedSocialProvider(options: {
  report: unknown; expectedScope: SocialManifest['scope']; mode: 'fixture' | 'live'; now?: () => string;
}): InsightsProvider {
  let report: AnalysisReport | undefined;
  try { report = readAnalysisReport(options.report); } catch { /* corrupted bundles degrade */ }
  const scope = structuredClone(options.expectedScope), now = options.now ?? (() => new Date().toISOString());
  return createSocialAnalysisProvider({ mode: 'trial_file', dataMode: report?.mode === 'fixture' ? 'fixture' : options.mode,
    readTrial: async (platform, query) => {
      if (!report || report.mode !== options.mode) return unavailableInsights();
      const m = report.prepared.manifest;
      if (platform !== m.platform || query.trim() !== scope.productStory.trim()
        || Object.keys(m.scope).some(key => m.scope[key as keyof typeof scope] !== scope[key as keyof typeof scope])
        || timestamp(now()) > timestamp(m.usableUntil) || timestamp(now()) < timestamp(report.review.reviewedAt || report.completedAt)) return unavailableInsights();
      return insightsFromAnalysis(report);
    }
  });
}
