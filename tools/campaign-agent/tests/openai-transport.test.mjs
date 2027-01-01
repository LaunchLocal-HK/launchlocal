import test from 'node:test';
import assert from 'node:assert/strict';
import { createServerOpenAI } from '../scripts/lib/openai-transport.mjs';
import { runCampaign } from '../dist/features/agents/campaign/workflow.js';
import { fixtureProvider, campaignInput } from '../examples/xiaohongshu/fixture-provider.mjs';
import { complianceAuditSchema } from '../dist/features/agents/campaign/schemas.js';
const env = {OPENAI_API_KEY:'offline-test-only', OPENAI_MODEL:'offline-model'};
const sdk = create => class {
  constructor(options) {
    assert.equal(options.maxRetries, 0);
    assert.equal(options.apiKey, env.OPENAI_API_KEY);
    this.responses = {create};
  }
};
test('absent server key or model cannot start the SDK', () => {
  for (const config of [{}, {...env,OPENAI_MODEL:' '},{...env,OPENAI_API_KEY:' '}])
    assert.throws(() => createServerOpenAI(sdk(),config),{code:'PROVIDER_NOT_CONFIGURED'});
});
test('server transport passes structured schemas and signal, keeps secrets out of input', async () => {
  const stages = [];
  const {llm} = createServerOpenAI(sdk(async (body, {signal}) => {
    const {name:stage, schema, strict} = body.text.format;
    stages.push(stage);
    assert.equal(strict,true);
    assert.equal(body.model,env.OPENAI_MODEL);
    assert.equal(body.store,false);
    assert.ok(signal instanceof AbortSignal);
    assert.ok(!JSON.stringify(body).includes(env.OPENAI_API_KEY));
    if (stage === 'compliance') assert.ok(schema.properties.assets.items.required.includes('rewrites'));
    const data = await fixtureProvider().complete({stage,payload:JSON.parse(body.input)});
    return {status:'completed',output_text:JSON.stringify(data)};
  }),env);
  const result = await runCampaign(campaignInput,{llm});
  assert.match(result.caption,/69元/);
  assert.deepEqual(stages,['brief','platform_copy','customer_replies','compliance']);
  assert.ok(!complianceAuditSchema.properties.assets.items.required.includes('rewrites'));
});
test('refusal, truncation and malformed JSON cannot return a campaign or multiply retries',async () => {
  for (const response of [
    {status:'incomplete',output_text:'{}'}, {status:'completed',output_text:'bad'},
    {status:'completed',output_text:'{}',output:[{type:'message',content:[{type:'refusal'}]}]}
  ]) {
    let calls = 0;
    const {llm} = createServerOpenAI(sdk(async () => {calls++; return response;}), env);
    await assert.rejects(runCampaign(campaignInput,{llm}), {stage:'brief'});
    assert.equal(calls,response.output ? 1 : 3);
  }
});
