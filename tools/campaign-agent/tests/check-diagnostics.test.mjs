import test from 'node:test';
import OpenAI from 'openai';
import assert from 'node:assert/strict';
import { diagnoseCheck } from '../scripts/lib/check-diagnostics.mjs';
import { createServerOpenAI } from '../scripts/lib/openai-transport.mjs';

test('probe exposes HTTP status once without provider messages or secrets',async()=>{
  for (const status of [400,401,402,403,404,408,422,429,503]) {
    let calls=0;
    class Fake {
      responses={create:async()=>{calls++;throw {status,message:'private',code:'private',error:{type:'private'}};}};
    }
    const check=createServerOpenAI(Fake,{OPENAI_API_KEY:'private',OPENAI_MODEL:'example/model'});
    const result=await check.checkConnection().catch(diagnoseCheck);
    assert.equal(calls,1);
    assert.equal(result.status,status);
    assert.doesNotMatch(JSON.stringify(result),/private/);
  }
  assert.equal(diagnoseCheck({status:400,code:'invalid_json_schema'}).providerCode,'invalid_json_schema');
  assert.equal(diagnoseCheck({cause:{cause:{code:'ENOTFOUND'}}}).reason,'ENOTFOUND');
  assert.equal(diagnoseCheck({name:'APIUserAbortError'}).code,'TIMEOUT');
});

test('probe checks refusal, truncation, JSON, schema and boolean result',async()=>{
  for(const [response,code] of [
    [{status:'completed',output_text:'{"ok":true}'},undefined],
    [{status:'completed',output_text:'{"ok":false}'},'CHECK_FALSE'],
    [{status:'completed',output_text:'{}'},'INVALID_SCHEMA'],
    [{status:'completed',output_text:'private'},'INVALID_JSON'],
    [{status:'incomplete'},'INCOMPLETE_RESPONSE'],
    [{output:[{type:'message',content:[{type:'refusal'}]}]},'MODEL_REFUSAL']
  ]) {
    class Fake {responses={create:async()=>response};}
    const result=await createServerOpenAI(Fake,{OPENAI_API_KEY:'private',OPENAI_MODEL:'example/model'}).checkConnection().catch(diagnoseCheck);
    assert.equal(result.code,code);
    assert.equal(result.ok,!code);
  }
});
test('recognizes actual SDK exceptions with generic Error names',()=>{
  assert.equal(diagnoseCheck(new OpenAI.APIConnectionTimeoutError({})).code,'TIMEOUT');
  assert.equal(diagnoseCheck(new OpenAI.APIUserAbortError({})).code,'TIMEOUT');
  assert.equal(diagnoseCheck(new OpenAI.APIConnectionError({})).code,'NETWORK_ERROR');
  assert.equal(diagnoseCheck(new OpenAI.OpenAIError('private')).code,'SDK_ERROR');
});
test('reports certificate failures from nested SDK fetch errors without revealing messages',()=>{
  const cause = new TypeError('private',{cause:Object.assign(new Error('private'),{code:'CERT_REVOKED'})});
  const result = diagnoseCheck(new OpenAI.APIConnectionError({cause}));
  assert.equal(result.code,'TLS_ERROR');
  assert.equal(result.reason,'CERT_REVOKED');
  assert.doesNotMatch(JSON.stringify(result),/private/);
});
