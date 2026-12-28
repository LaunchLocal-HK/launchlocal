import { AgentError } from './errors.js';
import { assertSchema } from './schema-validation.js';
import type { JsonSchema, LLMProvider, ModelRequest } from './types.js';

// SDK transport is intentionally NOT implemented until the endpoint/model is chosen.
// A future server-only transport reads secrets, calls the SDK, handles refusal/truncation,
// respects signal, disables SDK retries (we retry here), and returns parsed JSON.
export type OpenAITransport = (request: ModelRequest) => Promise<unknown>;
export type GenerationResult =
  | { ok: true; data: unknown; attempts: number }
  | { ok: false; data: null; attempts: number; error: { code: string; stage: ModelRequest['stage'] } };

export async function generate_package(
  generation_context: Omit<ModelRequest, 'responseSchema'>,
  platform_schema: JsonSchema,
  transport?: OpenAITransport
): Promise<GenerationResult> {
  const stage = generation_context.stage;
  if (!transport) return { ok: false, data: null, attempts: 0, error: { code: 'PROVIDER_NOT_CONFIGURED', stage } };
  for (let attempts = 1; attempts <= 3; attempts++) {
    if (generation_context.signal.aborted) return { ok: false, data: null, attempts: attempts - 1, error: { code: 'ABORTED', stage } };
    try {
      const data = await transport({ ...generation_context, payload: structuredClone(generation_context.payload), responseSchema: structuredClone(platform_schema) });
      if (generation_context.signal.aborted) return { ok: false, data: null, attempts, error: { code: 'ABORTED', stage } };
      assertSchema(data, platform_schema);
      return { ok: true, data, attempts };
    } catch (error) {
      const cancelled = generation_context.signal.aborted || error instanceof AgentError && error.code === 'ABORTED';
      if (cancelled) return { ok: false, data: null, attempts, error: { code: 'ABORTED', stage } };
      if (error instanceof AgentError && error.code === 'PROVIDER_NOT_CONFIGURED')
        return { ok: false, data: null, attempts, error: { code: error.code, stage } };
      if (attempts === 3) return {
        ok: false, data: null, attempts,
        error: { code: error instanceof AgentError && error.code === 'INVALID_SCHEMA' ? 'INVALID_MODEL_OUTPUT' : 'MODEL_ERROR', stage }
      };
    }
  }
  throw new Error('Unreachable retry state.');
}

// Adapter into the existing workflow. Failures use the existing structured HTTP error path.
// No mock fallback, no invented package, no network call when transport is omitted.
export function createOpenAIProvider(transport?: OpenAITransport): LLMProvider {
  return {
    mode: 'live',
    async complete({ responseSchema, ...context }) {
      const result = await generate_package(context, responseSchema, transport);
      if (result.ok) return result.data;
      const status = result.error.code === 'PROVIDER_NOT_CONFIGURED' ? 503 : result.error.code === 'ABORTED' ? 499 : 502;
      throw new AgentError(result.error.code, 'Generation unavailable; no content was fabricated.', status, result.error.stage);
    }
  };
}
