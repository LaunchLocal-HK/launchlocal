import { createSocialAnalysisProvider, unavailableInsights, type InsightsProvider } from './insights.js';
import { AgentError } from './errors.js';

/** Server-side integration boundary; no vendor URL, key or HTTP request is built in. */
export type SocialApiRequest = { platform: string; query: string; signal: AbortSignal };
export type SocialApiOptions = {
  // Declare only platforms actually supported by the configured endpoint/contract.
  supportedPlatforms: readonly string[];
  dataMode?: 'fixture' | 'live';
  fetchData?: (request: SocialApiRequest) => Promise<unknown>;
  // May map ready-made insights or analyze raw data. Must return standard insights.
  normalizeData?: (raw: unknown, request: SocialApiRequest) => Promise<unknown>;
};

export function createSocialApiProvider(options: SocialApiOptions = { supportedPlatforms: [] }): InsightsProvider {
  const supported = new Set(options.supportedPlatforms);
  const { fetchData, normalizeData } = options;
  return createSocialAnalysisProvider({
    mode: 'external_api', dataMode: options.dataMode ?? 'live',
    async requestExternal(platform, query, suppliedSignal) {
      // Do not charge for a lookup that cannot be normalized or reuse another platform's data.
      if (!supported.has(platform) || !fetchData || !normalizeData) return unavailableInsights();
      const request = { platform, query, signal: suppliedSignal ?? new AbortController().signal };
      const checkCancelled = () => {
        if (request.signal.aborted) throw new AgentError('ABORTED', 'Request cancelled.', 499, 'social_fetch');
      };
      checkCancelled();
      const raw = await fetchData(request);
      checkCancelled();
      const insights = await normalizeData(raw, request);
      checkCancelled();
      return insights; // Existing provider validates schema and degrades on errors.
    }
  });
}
