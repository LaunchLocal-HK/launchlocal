import type { LLMProvider, ModelRequest } from './types.js';
import { AgentError } from './errors.js';

// Inject a team-selected server-side SDK/router adapter here.
// complete() must return parsed JSON and respect request.signal.
export function createProvider(complete: (request: ModelRequest) => Promise<unknown>, mode: LLMProvider['mode'] = 'live'): LLMProvider {
  return { mode, complete };
}
export const unconfiguredProvider: LLMProvider = {
  mode: 'live',
  async complete() {
    throw new AgentError('PROVIDER_NOT_CONFIGURED', 'No model provider has been configured.', 503);
  }
};
