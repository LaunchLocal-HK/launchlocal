import test from 'node:test';
import assert from 'node:assert/strict';
import { runCampaign, prepareSocialBatch, reviewSocialInput, analyzeSocialBatch } from '../dist/features/agents/campaign/index.js';
import { sampleQuality } from '../dist/features/agents/campaign/sample-quality.js';
import { campaignInput,fixtureProvider } from '../examples/xiaohongshu/fixture-provider.mjs';
import manifest from '../examples/social/raw/xiaohongshu/manifest.json' with {type:'json'};

const merchant = {id:'gift',text:'礼盒款69元'};
const asset = (text,sourceFactIds=['gift']) => ({text,sourceFactIds,missingInformation:[]});
const input = {...campaignInput,outputProfile:'legacy',productFacts:[merchant]};
const run = (text,config=input,ids=['gift']) => runCampaign(config,{llm:fixtureProvider({platform_copy:asset(text,ids)})});

test('one local correction preserves surrounding copy, goes through audit and costs no model retry',async()=>{
  const llm=fixtureProvider({platform_copy:asset('看看这款木梳。礼盒款999元。')});
  const out=await runCampaign(input,{llm});
  assert.equal(out.caption,'看看这款木梳。礼盒款69元。');
  assert.equal(llm.calls.length,4);
  const audit=llm.calls.at(-1).payload;
  assert.equal(audit.assets[0].text,out.caption);
  assert.deepEqual(audit.assets[0].sourceFactIds,['gift']);
  assert.ok(out.package.compliance.warnings.some(w=>w.includes('platform_copy.text')));
  assert.equal(out.status,'needs_approval');
});
test('repair never guesses from a story, another SKU, conflicting evidence or multiple mistakes',async()=>{
  for (const request of [
    run('礼盒款999元',input,['product-story']),run('礼盒款999元。礼盒款888元'),
    run('单梳款999元'),run('原价礼盒款999元'),run('礼盒款999美元'),
    run('礼盒款999元',{...input,productFacts:[merchant,{id:'other',text:'单梳款39元'}]}),
    run('礼盒款999元',{...input,productFacts:[merchant,{id:'conflict',text:'礼盒款79元'}]})
  ].map(p=>assert.rejects(p,{code:'UNSUPPORTED_FACT_CLAIM'}))) await request;
});
test('only a single precisely qualified inventory or dispatch value is restored',async()=>{
  for(const [wrong,correct] of [['库存100件','库存30件'],['付款后24小时内发货','付款后48小时内发货']]){
    const out=await run(wrong,{...input,productFacts:[{id:'gift',text:correct}]});
    assert.equal(out.caption,correct);
  }
});
test('claim evidence blocks invented claims even without a model judge, and checks rewrite proposals',async()=>{
  for(const text of ['我用了一个月，头发明显变多了','再也不用担心脱发','很多消费者都在回购','每一把都由老师傅亲手制作','送给长辈一定会喜欢']){
    const out=await runCampaign(input,{llm:fixtureProvider({platform_copy:asset(text)}),llmJudge:false});
    assert.equal(out.package.compliance.outcome,'blocked',text);
    assert.ok(out.package.compliance.flags.some(f=>f.rule.startsWith('unsupported_')));
  }
  const llm=fixtureProvider({compliance:{assets:[{id:'platformCopy',audit:{checklistResults:[]},
    rewrites:[{ruleId:'fact_consistency',...asset('我用了这个产品')}] }]}});
  const out=await runCampaign(input,{llm});
  const flag=out.package.compliance.flags.find(f=>f.rule==='fact_consistency' && f.assetId==='platformCopy');
  assert.equal(flag.rewriteStatus,'blocked'); assert.equal(flag.safeRewrite,'');
});
test('craft requires matching evidence, and direct quotation still cannot authorize a medical guarantee',async()=>{
  for(const [text,blocked] of [['纯手工制作',false],['保证治疗脱发',true]]){
    const out=await run(text,{...input,productFacts:[{id:'gift',text}]});
    assert.equal(out.package.compliance.outcome==='blocked',blocked);
  }
});
const now=()=> '2026-12-29T11:00:00Z';
const row={kind:'post',sourceId:'p1',parentId:'',platform:manifest.platform,category:manifest.scope.category,
  title:'木梳礼盒',text:'如何挑礼物',publishedAt:'',authorRole:'unknown'};
test('sample diagnostics separate repeated content from IDs and do not bypass review',async()=>{
  const p=prepareSocialBatch(manifest,[row,row,{...row,sourceId:'p2',title:'木 梳礼盒'}],['p1','p2'],now());
  const quality=sampleQuality(p);
  assert.equal(quality.repeatedTextRatio,0.5);assert.equal(quality.duplicateSourceIds,1);
  assert.equal(quality.undated,2);assert.equal(quality.consumerComments,0);
  assert.equal(quality.distinctTexts,1);assert.equal(quality.relevanceReviewed,false);
  let calls=0;
  const options={reportId:'r1',now,model:'offline',transport:async r=>{
    calls++;assert.equal(r.payload.quality.relevanceReviewed,true);
    assert.ok(!JSON.stringify(r.payload.quality).includes('p1'));
    return {observations:[],limitations:[]};
  }};
  assert.equal((await analyzeSocialBatch(p,options)).error,'INPUT_REVIEW_REQUIRED');
  assert.equal(calls,0);
  const approved=reviewSocialInput(p,{privacyChecked:true,relevanceChecked:true,reviewer:'test',note:'fixture'},now());
  const result=await analyzeSocialBatch(approved,options);
  assert.equal(result.review.status,'pending');
  assert.match(result.response.limitations[0],/没有已确认的消费者评论/);
  assert.equal(calls,1);
});
test('age is measured at collection, not when replaying an archived batch',()=>{
  const m={...manifest,dataWindow:{start:'',end:''}};
  const old={...row,publishedAt:'2026-01-01T00:00:00Z'};
  const quality=sampleQuality(prepareSocialBatch(m,[old],['p1'],now()));
  assert.equal(quality.olderThan90Days,1);
  assert.equal(quality.undated,0);
  assert.match(quality.hints.join(' '),/超过90天/);
});
test('a second error in another stage is blocked even if independently repairable',async()=>{
  const base=fixtureProvider();
  const replies=await base.complete({stage:'customer_replies',payload:{input}});
  replies.price=asset('礼盒款789元');
  const llm=fixtureProvider({platform_copy:asset('礼盒款999元'),customer_replies:replies});
  await assert.rejects(runCampaign(input,{llm}),{code:'UNSUPPORTED_FACT_CLAIM',stage:'customer_replies'});
});
