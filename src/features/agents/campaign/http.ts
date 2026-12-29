import { AgentError } from './errors.js';
import { runCampaign, type CampaignDependencies } from './workflow.js';
const MAX_BODY_BYTES = 64 * 1024;
async function readJson(request: Request): Promise<unknown> {
  if (!request.headers.get('content-type')?.toLowerCase().includes('application/json'))
    throw new AgentError('UNSUPPORTED_MEDIA_TYPE', 'Expected application/json.', 415);
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES)
    throw new AgentError('PAYLOAD_TOO_LARGE', 'Request body is too large.', 413);
  const reader = request.body?.getReader();
  if (!reader) throw new AgentError('INVALID_JSON', 'Request body is empty.');
  let bytes = 0, body = '';
  const decoder = new TextDecoder();
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new AgentError('PAYLOAD_TOO_LARGE', 'Request body is too large.', 413);
      }
      body += decoder.decode(chunk.value, { stream: true });
    }
    body += decoder.decode();
    try { return JSON.parse(body); } catch { throw new AgentError('INVALID_JSON', 'Invalid JSON body.'); }
  } finally { reader.releaseLock(); }
}
function createPost(run: (raw: unknown, signal: AbortSignal) => Promise<unknown>) {
  return async (request: Request): Promise<Response> => {
    try {
      return Response.json(await run(await readJson(request), request.signal));
    } catch (error) {
      const e = error instanceof AgentError ? error : new AgentError('INTERNAL_ERROR', 'Request failed.', 500);
      return Response.json({ error: e.message, code: e.code, stage: e.stage ?? null }, { status: e.httpStatus });
    }
  };
}
export function createCampaignPost(deps: CampaignDependencies) {
  return createPost((raw, signal) => runCampaign(raw, deps, signal));
}
