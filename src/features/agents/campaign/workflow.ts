import { createFactRepair } from './fact-repair.js';
import { AgentError } from './errors.js';
import { normalizeInput } from './input.js';
import { loadPlaybook } from '../playbooks/loader.js';
import { assertSchema, readAudit } from './schemas.js';
import { checkAsset, buildComplianceFlags, type AssetAudit } from './compliance.js';
import { readInsights } from './insights.js';
import { buildGenerationContext } from './context.js';
import type { JsonSchema, LLMProvider, ModelStage, Playbook } from './types.js';
import { playbooks } from '../playbooks/index.js';
import { prompts } from './prompts.js';
import { campaignInputSchema, campaignOutputSchema, socialAnalysisSchema, briefSchema, copyAssetSchema, platformContentSchema, repliesSchema, complianceAuditSchema } from './schemas.js';
import { buildTracking, validateTracking } from './tracking.js';
import type { CampaignInput } from './campaignInput.js';
import type { SocialAnalysisProvider } from './types.js';
import { contentFields, replyTopics, type CampaignPackage, type CopyAsset, type PlatformContent, type PlatformCopy, type CustomerReplies,
  type CampaignOutput, type SocialAnalysis, type StructuredBrief } from './campaignOutput.js';

export type CampaignDependencies = {
  llm: LLMProvider; social?: SocialAnalysisProvider;
  playbooks?: Record<string, Playbook>; timeoutMs?: number; llmJudge?: boolean; requireSocial?: boolean;
};
const unavailable: SocialAnalysis = {
  available: false, summary: '', sources: [], reason: 'No external social analysis provider is configured.'
};

function readSocial(raw: unknown): SocialAnalysis {
  assertSchema(raw, socialAnalysisSchema);
  const value = structuredClone(raw) as SocialAnalysis;
  const invalid = () => { throw new AgentError('INVALID_SOCIAL_OUTPUT', 'Social analysis lacks valid availability or source metadata.', 502, 'social_fetch'); };
  if (value.insights) {
    value.insights = readInsights(value.insights);
    if (value.insights.available !== value.available) invalid();
  }
  if (!value.available) {
    if (value.summary || value.sources.length || !value.reason.trim()) invalid();
  } else {
    if (!value.summary.trim() || (!value.sources.length && !value.insights?.available)) invalid();
    for (const source of value.sources) {
      let url: URL;
      try { url = new URL(source.url); } catch { return invalid(); }
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password
        || !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(source.observedAt)
        || !Number.isFinite(Date.parse(source.observedAt))) invalid();
    }
  }
  return structuredClone(value);
}

export async function runCampaign(raw: unknown, deps: CampaignDependencies, parentSignal?: AbortSignal): Promise<CampaignOutput> {
  assertSchema(raw, campaignInputSchema);
  const { tracking, ...baseInput } = raw as CampaignInput;
  validateTracking(tracking); // Reject invalid URLs/IDs before paid calls.
  const trackingInput = structuredClone(tracking);
  const registry = deps.playbooks ?? playbooks;
  const book = loadPlaybook(baseInput.platform, registry);
  const input = normalizeInput(structuredClone(baseInput), { [book.id]: book });
  const timeout = deps.timeoutMs ?? 60000;
  if (!Number.isFinite(timeout) || timeout <= 0 || timeout > 60000)
    throw new AgentError('INVALID_TIMEOUT', 'Stage timeout must be between 1 and 60000 ms.', 500);
  const trace: CampaignOutput['trace'] = [];

  // Both adapters have bounded waits, cancellation, and redacted vendor failures.
  async function execute<T>(stage: ModelStage | 'social_fetch', kind: 'model' | 'external_api',
    action: (signal: AbortSignal) => Promise<unknown>, parse: (value: unknown) => T): Promise<T> {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let onAbort: (() => void) | undefined;
    const started = Date.now();
    try {
      if (parentSignal?.aborted) throw new AgentError('ABORTED', 'Request cancelled.', 499, stage);
      const stop = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new AgentError(kind === 'model' ? 'MODEL_TIMEOUT' : 'SOCIAL_TIMEOUT', 'Stage timed out.', 504, stage));
        }, kind === 'external_api' && deps.timeoutMs === undefined ? 20000 : timeout);
        onAbort = () => { controller.abort(); reject(new AgentError('ABORTED', 'Request cancelled.', 499, stage)); };
        parentSignal?.addEventListener('abort', onAbort, { once: true });
      });
      const result = parse(await Promise.race([action(controller.signal), stop]));
      trace.push({ stage, kind, durationMs: Date.now() - started });
      return result;
    } catch (error) {
      if (error instanceof AgentError) {
        if (error.code === 'INVALID_SCHEMA') throw new AgentError(
          kind === 'model' ? 'INVALID_MODEL_OUTPUT' : 'INVALID_SOCIAL_OUTPUT', 'Adapter output failed schema validation.', 502, stage);
        throw error;
      }
      throw new AgentError(kind === 'model' ? 'MODEL_ERROR' : 'SOCIAL_ERROR', 'Adapter stage failed.', 502, stage);
    } finally {
      if (timer) clearTimeout(timer);
      if (onAbort) parentSignal?.removeEventListener('abort', onAbort);
    }
  }

  const social = deps.social;
  let socialAnalysis = structuredClone(unavailable);
  if (social) {
    try {
      socialAnalysis = await execute('social_fetch', 'external_api',
        signal => social.analyze({ input: structuredClone(input), signal }), readSocial);
    } catch (error) {
      if (parentSignal?.aborted || error instanceof AgentError && error.code === 'ABORTED') throw error;
      socialAnalysis.reason = 'External social analysis failed, timed out or was invalid. Continuing without external data.';
    }
  }
  if (deps.requireSocial && !socialAnalysis.available)
    throw new AgentError('SOCIAL_REQUIRED', 'Reviewed social evidence required for this run.', 409, 'social_fetch');
  // Shared request-local state: every role receives a snapshot and writes only its own output.
  const state: Partial<CampaignPackage> = {};
  const context = buildGenerationContext(input, book, socialAnalysis);
  async function model<T>(stage: ModelStage, schema: JsonSchema, parse: (value: unknown) => T, extra = {}) {
    return execute(stage, 'model', signal => deps.llm.complete({
      stage, system: prompts[stage], payload: structuredClone({ ...context, package: state, ...extra }),
      responseSchema: structuredClone(schema), signal
    }), value => { assertSchema(value, schema); return parse(value); });
  }
  const repair = createFactRepair(input.productFacts);
  function facts<T extends { sourceFactIds: string[] }>(value: T, stage: ModelStage, path: string = stage): T {
    if (value.sourceFactIds.some(id => !input.productFacts.some(fact => fact.id === id)))
      throw new AgentError('UNKNOWN_FACT_REFERENCE', 'Output cited an unknown product fact.', 502, stage);
    return structuredClone(repair.verify(value, stage, path));
  }
  const brief = state.brief = await model('brief', briefSchema, value => facts(value as StructuredBrief, 'brief'));
  const platformCopy: PlatformCopy = state.platformCopy = input.outputProfile === 'complete'
    ? await model('platform_copy', platformContentSchema, value => {
      const content = facts(value as PlatformContent, 'platform_copy');
      content.decodedTradeTerms = content.decodedTradeTerms.map((term,i) => facts(term, 'platform_copy', 'decodedTradeTerms.' + i));
      return { ...content, text: content.caption };
    })
    : await model('platform_copy', copyAssetSchema, value => {
      const copy = facts(value as CopyAsset, 'platform_copy');
      return { ...copy, caption: copy.text, hook: '', shortVideoScript: '', communityPost: '', landingPageCopy: '', decodedTradeTerms: [] };
    });
  const clarifications: Record<typeof replyTopics[number],string> = {
    price:'请问您想了解哪一款的报价？', stock:'请问您需要哪一款、多少件？',
    shipping:'请问您的收件地区是哪里？', authenticity:'请问您想核实商品的哪项来源信息？',
    afterSales:'请问您想了解哪种售后情况？'
  };
  const clarified: string[] = [];
  const customerReplies = state.customerReplies = await model('customer_replies', repliesSchema, value => {
    const replies = structuredClone(value as CustomerReplies);
    for (const topic of replyTopics) {
      const reply = replies[topic];
      if (input.locale === 'zh-CN' && !reply.text.trim() && !reply.sourceFactIds.length
          && reply.missingInformation.some(item => item.trim())) {
        reply.text = clarifications[topic];
        clarified.push(topic);
      }
      replies[topic] = facts(reply, 'customer_replies', 'customerReplies.' + topic);
    }
    return structuredClone(replies);
  });
  const assets = [
    { id: 'platformCopy', text: platformCopy.text, sourceFactIds: platformCopy.sourceFactIds },
    ...(input.outputProfile === 'complete' ? [
      ...contentFields.filter(field => field !== 'caption').map(field => ({ id: `platformCopy.${field}`, text: platformCopy[field], sourceFactIds: platformCopy.sourceFactIds })),
      ...platformCopy.decodedTradeTerms.map((term, i) => ({ id: `platformCopy.decodedTradeTerms.${i}`, text: `${term.term}：${term.explanation}`, sourceFactIds: term.sourceFactIds }))
    ] : []),
    ...replyTopics.map(topic => ({ id: `customerReplies.${topic}`, text: customerReplies[topic].text, sourceFactIds: customerReplies[topic].sourceFactIds }))
  ];
  const cited = (asset: typeof assets[number]) => input.productFacts.filter(f => asset.sourceFactIds.includes(f.id));
  const deterministicChecks = assets.map(asset => ({ id: asset.id, validation: checkAsset(asset.text, book, input.claimsToAvoid, undefined, cited(asset)) }));
  const audit: AssetAudit[] = deps.llmJudge === false ? [] : await model('compliance', complianceAuditSchema, value => {
    const rows = (value as { assets: AssetAudit[] }).assets;
    if (new Set(rows.map(row => row.id)).size !== rows.length || rows.some(row => !assets.some(asset => asset.id === row.id)))
      throw new AgentError('INVALID_MODEL_OUTPUT', 'Compliance returned duplicate or unknown asset IDs.', 502, 'compliance');
    for (const row of rows) {
      const rewrites = row.rewrites ?? [];
      if (new Set(rewrites.map(rewrite => rewrite.ruleId)).size !== rewrites.length
        || rewrites.some(rewrite => !deterministicChecks.find(asset => asset.id === row.id)?.validation.checks.some(check => check.id === rewrite.ruleId)))
        throw new AgentError('INVALID_MODEL_OUTPUT', 'Rewrite references duplicate or unknown rule IDs.', 502, 'compliance');
      for (const rewrite of rewrites) facts(rewrite, 'compliance');
    }
    return rows.map(row => ({ id: row.id, audit: readAudit(row.audit), rewrites: row.rewrites ?? [] }));
  }, { assets, deterministicChecks, checklist: book.checklist.filter(rule => rule.enabled && rule.configured && rule.kind === 'semantic') });
  const checked = assets.map(asset => ({
    id: asset.id,
    validation: checkAsset(asset.text, book, input.claimsToAvoid, audit.find(row => row.id === asset.id)?.audit, cited(asset))
  }));
  const briefIncomplete = !brief.objective.trim() || !brief.audienceHypothesis.trim() || !brief.contentAngle.trim();
  const compliance = state.compliance = {
    outcome: checked.some(asset => asset.validation.outcome === 'blocked') || briefIncomplete ? 'blocked' as const : 'needs_review' as const,
    assets: checked,
    flags: buildComplianceFlags(checked, audit, book, input.claimsToAvoid, input.productFacts),
    warnings: [
      ...repair.warning(),
      'Merchant review is required. These checks do not certify legal compliance.',
      'Suggested rewrites are not applied automatically; semantic checks on rewrites remain unassessed until rerun or human review.',
      ...(clarified.length ? ['Clarification only, merchant information required: ' + clarified.join(', ')] : []),
      ...(input.outputProfile === 'legacy' ? ['Legacy profile produces caption only; other campaign text slots are empty.'] : []),
      ...(!socialAnalysis.available ? ['External social analysis is unavailable; no live trend claims are supported.'] : []),
      ...(briefIncomplete ? ['Structured brief is incomplete. Missing fields were not invented.'] : []),
      ...(brief.missingInformation.length || platformCopy.missingInformation.length || replyTopics.some(topic => customerReplies[topic].missingInformation.length)
        ? ['Some product or campaign information is missing; review the missingInformation fields.'] : [])
    ]
  };
  if (parentSignal?.aborted) throw new AgentError('ABORTED', 'Request cancelled.', 499, 'tracking');
  const started = Date.now();
  const trackingAssets = state.tracking = buildTracking(input.platform, trackingInput, input.variant?.version);
  trace.push({ stage: 'tracking', kind: 'code', durationMs: Date.now() - started });
  const output: CampaignOutput = {
    status: 'needs_approval', caption: platformCopy.text, platform: input.platform, market: input.market, locale: input.locale,
    outputProfile: input.outputProfile, ...(input.variant ? { variant: input.variant } : {}),
    mode: deps.llm.mode === 'fixture' || social?.mode === 'fixture' ? 'fixture' : 'live',
    socialAnalysis, provenance: { generation: deps.llm.mode, social: social?.mode ?? 'unavailable' },
    playbook: { id: book.id, version: book.version, status: book.status },
    package: { brief, platformCopy, customerReplies, compliance, tracking: trackingAssets }, trace
  };
  assertSchema(output, campaignOutputSchema);
  return output;
}
