import { createOpenAIProvider } from './openai-provider.js';
import { analyzeSocialBatch, type AnalysisRequest, type AnalysisReport } from './social-analysis.js';
import type { ModelRequest, LLMProvider } from './types.js';

/** Same server-side SDK client/model/config can handle separate analysis and generation requests.
 * Injected transport must honor signal, return parsed JSON, reject refusal/truncation, and disable SDK retries.
 * Credentials belong in that server-only closure, never in payloads. No default SDK or HTTP call is installed.
 */
export type SharedOpenAITransport = (request: AnalysisRequest | (ModelRequest & { model: string })) => Promise<unknown>;
export function createSharedOpenAIProviders(options: { model: string; transport?: SharedOpenAITransport; mode?: 'fixture' | 'live' }) {
  const model = options.model, transport = options.transport, mode = options.mode ?? 'live';
  if (!model.trim() || model.length > 100) throw new Error('A model identifier is required.');
  const generation = createOpenAIProvider(transport ? request => transport({ ...request, model }) : undefined);
  const llm: LLMProvider = { ...generation, mode };
  return {
    llm,
    analyze(prepared: unknown, settings: { reportId: string; signal?: AbortSignal; timeoutMs?: number; now?: () => string }): Promise<AnalysisReport> {
      return analyzeSocialBatch(prepared, { ...settings, model, mode, transport });
    }
  };
}
