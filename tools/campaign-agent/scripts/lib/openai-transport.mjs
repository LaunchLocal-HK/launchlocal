import OpenAIClient from 'openai';
import { createSharedOpenAIProviders } from '../../dist/features/agents/campaign/openai-shared.js';
import { AgentError } from '../../dist/features/agents/campaign/errors.js';
import { assertSchema } from '../../dist/features/agents/campaign/schema-validation.js';
function strictSchema(schema) {
    const result = structuredClone(schema);
    function visit(node) {
        if (node.properties) {
            node.required = Object.keys(node.properties);
            node.additionalProperties = false;
            for (const child of Object.values(node.properties))visit(child);
        }
        if (node.items) visit(node.items);
    }
    visit(result);
    return result;
}
export function createServerOpenAI(OpenAI = OpenAIClient, env = process.env) {
    const apiKey = env.OPENAI_API_KEY?.trim();
    const model = env.OPENAI_MODEL?.trim();
    const baseURL = env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1';
    if (!apiKey || !model || typeof OpenAI !== 'function') throw new AgentError('PROVIDER_NOT_CONFIGURED', 'Server OpenAI configuration is missing.', 503);
    if (![
        'https://api.openai.com/v1',
        'https://ai-gateway.vercel.sh/v1'
    ].includes(baseURL.replace(/\/$/, ''))) throw new AgentError('PROVIDER_NOT_CONFIGURED', 'Unexpected model gateway.', 503);
    const client = new OpenAI({
        apiKey,
        baseURL,
        maxRetries: 0
    });
    const transport = async ({ stage, system, payload, responseSchema, signal })=>{
        signal.throwIfAborted();
        const response = await client.responses.create({
            model,
            instructions: system,
            input: JSON.stringify(payload),
            store: false,
            .../^(?:openai\/)?gpt-5-mini$/.test(model) ? {
                reasoning: {
                    effort: 'minimal'
                }
            } : {},
            text: {
                format: {
                    type: 'json_schema',
                    name: stage,
                    strict: true,
                    schema: strictSchema(responseSchema)
                }
            }
        }, {
            signal
        });
        const refused = response.output?.some((item)=>item.type === 'message' && item.content.some((c)=>c.type === 'refusal'));
        if (refused || response.status !== 'completed' || !response.output_text) throw new AgentError(refused ? 'MODEL_REFUSAL' : response.status === 'incomplete' ? 'INCOMPLETE_RESPONSE' : 'INVALID_MODEL_OUTPUT', 'No complete structured response.', 502, stage === 'social_analysis' ? 'social_fetch' : stage);
        return JSON.parse(response.output_text);
    };
    const checkConnection = async ()=>{
        const responseSchema = {
            type: 'object',
            properties: {
                ok: {
                    type: 'boolean'
                }
            },
            required: [
                'ok'
            ],
            additionalProperties: false
        };
        const result = await transport({
            model,
            stage: 'brief',
            system: 'Return the JSON object with ok=true.',
            payload: {
                test: true
            },
            responseSchema,
            signal: AbortSignal.timeout(20000)
        });
        assertSchema(result, responseSchema);
        if (result.ok !== true) throw new AgentError('CHECK_FALSE', 'Probe returned false.');
        return {
            ok: true
        };
    };
    return {
        ...createSharedOpenAIProviders({
            model,
            mode: 'live',
            transport
        }),
        checkConnection
    };
}
