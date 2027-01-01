import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createZxkol } from '../scripts/lib/zxkol.mjs';
import { collectSocialData } from '../dist/features/agents/campaign/social-pipeline.js';
import { prepareSocialBatch,reviewSocialInput,analyzeSocialBatch,reviewSocialAnalysis } from '../dist/features/agents/campaign/index.js';
import { serveCampaign } from '../scripts/lib/campaign-runtime.mjs';
import { campaignInput,fixtureProvider } from '../examples/xiaohongshu/fixture-provider.mjs';
import template from '../examples/social/zxkol.manifest.json' with {type:'json'};
const env = {SOCIAL_ANALYSIS_BASE_URL:'https://zxkol.com/api/v1/zxkol',SOCIAL_ANALYSIS_API_KEY:'offline',
  SOCIAL_ANALYSIS_MODE:'external_api',SOCIAL_ANALYSIS_DATA_MODE:'live',CAMPAIGN_SERVER_TOKEN:'local-test'};
const manifest = {...template,license:'test',permissionEvidence:'test',usableUntil:new Date(Date.now()+86400000).toISOString(),
  permissions:{storage:'allowed',localAnalysis:'allowed',externalLlm:'allowed',derivedDisplay:'allowed'}};
const fake = async (url,opts) => {
  assert.equal(opts.headers.Authorization,'Bearer offline');
  assert.equal(opts.redirect,'error');
  const data = url.pathname.endsWith('search') ? {items:[{id:'1',title:'木梳 @user'},{id:'2',title:'木梳 @user'}]} :
    {comments:[{id:'3',text:'如何保养？',phone:'12345678'}]};
  return Response.json({ok:true,data});
};
for (const platform of ['xiaohongshu','douyin','kuaishou']) test(platform+' uses one ZXKOL gateway, with bounded sanitized samples',async()=>{
  const urls=[];
  const call=createZxkol(env,async (url,opts)=>{urls.push(url);return fake(url,opts);});
  const result=await collectSocialData({...manifest,platform},'木梳',call,{maxRequests:2});
  assert.equal(result.records.length,2);
  assert.equal(result.records[1].authorRole,'unknown');
  assert.doesNotMatch(JSON.stringify(result.records),/@user|12345678/);
  await call(platform,'get','1');await call(platform,'trends/list','');
  const prefix='/api/v1/zxkol/'+platform+'/';
  const type=platform==='xiaohongshu'?'notes':'videos';
  assert.deepEqual(urls.map(u=>u.pathname),[type+'/search',type+'/comments/list',type+'/get','trends/list'].map(p=>prefix+p));
  assert.equal(urls[0].searchParams.get('query'),'木梳');
  assert.equal(urls[1].searchParams.get('id'),'1');
});
test('no charges without permissions, bounded requests and empty fallback',async()=>{
  let calls=0;
  const call=async()=>{calls++;throw Error('offline');};
  await assert.rejects(collectSocialData(template,'木梳',call));
  await assert.rejects(collectSocialData(manifest,'木梳',call,{maxRequests:11}));
  assert.equal(calls,0);
  assert.equal((await collectSocialData(manifest,'木梳',call)).available,false);
  assert.equal(calls,1);
  const capped=await collectSocialData(manifest,'木梳',createZxkol(env,fake),{maxRequests:1});
  assert.equal(capped.requests,1);
});
const request=()=>new Request('http://localhost/api/campaign/package',{method:'POST',headers:{
  authorization:'Bearer local-test','content-type':'application/json'},body:JSON.stringify(campaignInput)});
test('route rejects missing config and bad credentials before model calls',async()=>{
  assert.equal((await serveCampaign(request(),{})).status,503);
  assert.equal((await serveCampaign(request(),{CAMPAIGN_SERVER_TOKEN:'other'})).status,401);
  assert.equal((await serveCampaign(request(),env)).status,503);
});
test('approved batch reaches route only with matching scope and hash',async()=>{
  const result=await collectSocialData(manifest,'木梳',createZxkol(env,fake));
  const batch=prepareSocialBatch(result.manifest,result.records,['1']);
  const reviewed=reviewSocialInput(batch,{reviewer:'test',note:'test',privacyChecked:true,relevanceChecked:true});
  const report=await analyzeSocialBatch(reviewed,{model:'offline',reportId:'r1',transport:async()=>({
    observations:[{id:'o1',text:'木梳',field:'hooks',evidenceIds:[batch.evidence[0].evidenceId]}],limitations:[]})});
  const approved=reviewSocialAnalysis(report,{reviewer:'test',note:'ok',revisionId:'r2',decisions:[{observationId:'o1',decision:'accepted',note:'ok'}]});
  const path=join(await mkdtemp(join(tmpdir(),'social-test-')),'report.json');
  const data=JSON.stringify(approved);
  await writeFile(path,data);
  const cfg={...env,SOCIAL_TENANT_ID:manifest.scope.tenantId,SOCIAL_TASK_ID:manifest.scope.taskId,SOCIAL_CATEGORY:manifest.scope.category,
    SOCIAL_REVIEWED_REPORT:path,SOCIAL_REPORT_SHA256:createHash('sha256').update(data).digest('hex')};
  for(const patch of [{},{SOCIAL_TENANT_ID:'other'},{SOCIAL_TASK_ID:'other'},{SOCIAL_REPORT_SHA256:'wrong'}]){
    const response=await serveCampaign(request(),{...cfg,...patch},()=>({llm:fixtureProvider()}));
    assert.equal(response.status,200);
    assert.equal((await response.json()).socialAnalysis.available,!Object.keys(patch).length);
  }
});

test('local request handler uses installed SDK, Vercel Responses and all four stages with mocked HTTP',async t=>{
  const POST = request => serveCampaign(request,process.env);
  const config={CAMPAIGN_SERVER_TOKEN:'local-test',OPENAI_API_KEY:'dummy-offline',OPENAI_MODEL:'example/offline',
    OPENAI_BASE_URL:'https://ai-gateway.vercel.sh/v1',SOCIAL_ANALYSIS_MODE:'external_api',SOCIAL_ANALYSIS_DATA_MODE:'live',SOCIAL_REVIEWED_REPORT:''};
  for(const [key,value] of Object.entries(config)){
    const old=process.env[key];
    t.after(()=>{if(old===undefined) delete process.env[key];else process.env[key]=old;});
    process.env[key]=value;
  }
  const stages=[];
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    assert.equal(String(url),'https://ai-gateway.vercel.sh/v1/responses');
    const body=JSON.parse(init.body);
    const stage=body.text.format.name;
    stages.push(stage);
    assert.equal(body.text.format.strict,true);
    const result=await fixtureProvider().complete({stage,payload:JSON.parse(body.input)});
    return Response.json({object:'response',status:'completed',output:[{type:'message',role:'assistant',
      content:[{type:'output_text',text:JSON.stringify(result),annotations:[]}]}]});
  });
  const response=await POST(request());
  assert.equal(response.status,200);
  const result=await response.json();
  assert.deepEqual(stages,['brief','platform_copy','customer_replies','compliance']);
  assert.equal(result.socialAnalysis.available,false);
  assert.match(result.caption,/69元/);
});

test('nested XHS notes are whitelisted and strict runs never pay for an absent report', async()=>{
  const {runCampaign}=await import('../dist/features/agents/campaign/workflow.js');
  const response = async()=>Response.json({ok:true,data:[
    {note:{id:'post1',title:'礼盒',desc:'木梳',user:'private',xsec_token:'private'}},
    {note:{id:'post2',platform:'douyin',title:'wrong'}},{model_type:'other'}
  ]});
  const result=await collectSocialData(manifest,'木梳',createZxkol(env,response),{maxRequests:1});
  assert.equal(result.records.length,1);
  assert.equal(result.records[0].text,'木梳');
  assert.doesNotMatch(JSON.stringify(result.records),/private/);
  const llm=fixtureProvider();
  await assert.rejects(runCampaign(campaignInput,{llm,requireSocial:true}),{code:'SOCIAL_REQUIRED'});
  assert.equal(llm.calls.length,0);
});
