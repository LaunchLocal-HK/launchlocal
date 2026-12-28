import type { JsonSchema, SocialAnalysisProvider } from './types.js';
import { assertSchema } from './schema-validation.js';
import { AgentError } from './errors.js';

export type SocialInsights = {
  source: string; captured_at: string; available: boolean;
  trends: string[]; hooks: string[]; tone: string[]; customer_questions: string[];
  competitor_positioning: string[]; confidence: 'unknown' | 'low' | 'medium' | 'high';
};
const list: JsonSchema = { type: 'array', maxItems: 80, items: { type: 'string', minLength: 1, maxLength: 2000 } };
const properties: Record<string, JsonSchema> = {
  source: { type: 'string', maxLength: 2000 }, captured_at: { type: 'string', maxLength: 100 }, available: { type: 'boolean' },
  trends: list, hooks: list, tone: list, customer_questions: list, competitor_positioning: list,
  confidence: { type: 'string', enum: ['unknown', 'low', 'medium', 'high'] }
};
export const insightsSchema: JsonSchema = { type: 'object', properties, required: Object.keys(properties), additionalProperties: false };
export const insightFields = ['trends', 'hooks', 'tone', 'customer_questions', 'competitor_positioning'] as const;
export function unavailableInsights(): SocialInsights {
  return { source: '', captured_at: '', available: false, trends: [], hooks: [], tone: [], customer_questions: [], competitor_positioning: [], confidence: 'unknown' };
}
export function readInsights(raw: unknown): SocialInsights {
  assertSchema(raw, insightsSchema);
  const value = raw as SocialInsights;
  if (!value.available) return unavailableInsights(); // Never pass stale content downstream as unavailable data.
  if (!value.source.trim() || !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value.captured_at)
    || !Number.isFinite(Date.parse(value.captured_at)) || !insightFields.some(key => value[key].length)
    || insightFields.some(key => value[key].some(item => !item.trim())))
    throw new AgentError('INVALID_SOCIAL_OUTPUT', 'Insights require a source, timestamp and non-empty observations.', 502, 'social_fetch');
  return structuredClone(value);
}

export interface InsightsProvider extends SocialAnalysisProvider {
  get_insights(platform: string, query: string, signal?: AbortSignal): Promise<SocialInsights>;
}
export type SocialProviderOptions = {
  mode: 'trial_file' | 'external_api';
  dataMode?: 'fixture' | 'live';
  // Injected by server-side CLI/app. No filesystem or network access is performed here.
  readTrial?: (platform: string, query: string, signal?: AbortSignal) => Promise<unknown>;
  requestExternal?: (platform: string, query: string, signal?: AbortSignal) => Promise<unknown>;
};
export function createSocialAnalysisProvider(options: SocialProviderOptions): InsightsProvider {
  const provider: InsightsProvider = {
    mode: options.dataMode ?? 'live',
    async get_insights(platform, query, signal) {
      if (signal?.aborted) throw new AgentError('ABORTED', 'Request cancelled.', 499, 'social_fetch');
      try {
        const loader = options.mode === 'trial_file' ? options.readTrial : options.requestExternal;
        if (!loader) return unavailableInsights();
        const raw = await loader(platform, query, signal);
        if (signal?.aborted) throw new AgentError('ABORTED', 'Request cancelled.', 499, 'social_fetch');
        return readInsights(raw);
      } catch (error) {
        if (signal?.aborted || error instanceof AgentError && error.code === 'ABORTED')
          throw new AgentError('ABORTED', 'Request cancelled.', 499, 'social_fetch');
        return unavailableInsights(); // File/HTTP/validation errors never invent data.
      }
    },
    async analyze({ input, signal }) {
      const insights = await provider.get_insights(input.platform, input.productStory, signal);
      return {
        available: insights.available,
        summary: insights.available ? 'Structured external observations; see insights. Not verified product facts.' : '',
        reason: insights.available ? '' : 'Social analysis is unavailable, invalid, or not configured.',
        sources: [], insights
      };
    }
  };
  return provider;
}
