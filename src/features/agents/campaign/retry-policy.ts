import { AgentError } from './errors.js';

// Decide from structured SDK metadata only. Never retain provider messages or bodies.
const permanent = new Set([
  'model_refusal', 'provider_not_configured', 'aborted', 'invalid_api_key', 'authentication_error',
  'permission_denied', 'forbidden', 'insufficient_quota', 'insufficient_credits', 'credits_exhausted',
  'insufficient_balance', 'quota_exceeded', 'quota_exhausted', 'billing_hard_limit_reached',
  'billing_required', 'payment_required', 'credit_balance_too_low', 'insufficient_funds', 'insufficient_balance_error', 'budget_exceeded', 'invalid_json_schema', 'model_not_found', 'invalid_request_error'
]);

// null stops retries. Local output validation errors use AgentError's default HTTP 400,
// which does not indicate an upstream bad request.
export function retryDelay(error: unknown, attempt: number): number | null {
  if (attempt >= 3) return null;
  const e = error as { status?: number; httpStatus?: number; code?: string; type?: string;
    error?: {code?: string; type?: string}; headers?: Headers | Record<string,string> } | null;
  const codes = [e?.code, e?.type, e?.error?.code, e?.error?.type];
  if (codes.some(code => typeof code === 'string' && permanent.has(code.toLowerCase()))) return null;
  if (error instanceof AgentError && ['INVALID_SCHEMA','INVALID_ANALYSIS_OUTPUT','INVALID_EVIDENCE_REFERENCE',
    'UNSUPPORTED_SOCIAL_CLAIM','INVALID_SOCIAL_BATCH','INVALID_MODEL_OUTPUT'].includes(error.code)) return 0;
  const status = Number(e?.status ?? e?.httpStatus);
  if (status >= 400 && status < 500 && ![408,409,429].includes(status)) return null;
  if (status === 429 || status === 408 || status === 409 || status >= 500) {
    const headers = e?.headers;
    const raw = headers instanceof Headers ? headers.get('retry-after') : headers?.['retry-after'] ?? headers?.['Retry-After'];
    const wait = raw ? (/^\d+(?:\.\d+)?$/.test(raw) ? Number(raw)*1000 : Date.parse(raw)-Date.now()) : 0;
    // Never retry earlier than requested if the gateway wants a long cooldown.
    if (wait > 10000) return null;
    return Math.max(500 * 2 ** (attempt - 1), Number.isFinite(wait) ? wait : 0);
  }
  return 0;
}

export function waitForRetry(ms: number, signal: AbortSignal): Promise<void> {
  if (!ms || signal.aborted) return Promise.resolve();
  return new Promise(resolve => {
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    }
    signal.addEventListener('abort', done, { once: true });
  });
}
