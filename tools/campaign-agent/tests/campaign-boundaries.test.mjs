import test from 'node:test';
import assert from 'node:assert/strict';
import { runCampaign } from '../dist/features/agents/campaign/workflow.js';
import { campaignInput, fixtureProvider } from '../examples/xiaohongshu/fixture-provider.mjs';
import { replyTopics } from '../dist/features/agents/campaign/campaignOutput.js';
const asset = (text, sourceFactIds = ['product-story']) => ({ text, sourceFactIds, missingInformation: [] });
const content = { hook:'了解礼盒', caption:'礼盒款69元', shortVideoScript:'展示木梳', communityPost:'看看礼盒',
  landingPageCopy:'木梳', decodedTradeTerms:[], sourceFactIds:['product-story'], missingInformation:[] };
const run = (overrides, input = {}) => runCampaign({ ...campaignInput, ...input }, { llm:fixtureProvider(overrides) });

test('trade term and explanation must each contain visible text', async () => {
  for (const key of ['term','explanation']) for (const blank of [' ', '\t\n　', '\u200b']) {
    const term = { term:'礼盒', explanation:'含梳子', sourceFactIds:['product-story'], [key]:blank };
    await assert.rejects(run({ platform_copy:{ ...content, decodedTradeTerms:[term] } }), { code:'INVALID_MODEL_OUTPUT' });
  }
});
test('legacy keeps all 80 missing fields and reports legacy limitations separately', async () => {
  const missingInformation = Array.from({length:80}, (_, i) => '缺项' + i);
  const out = await run({ platform_copy:{ ...asset('木梳'), missingInformation } }, { outputProfile:'legacy' });
  assert.deepEqual(out.package.platformCopy.missingInformation, missingInformation);
  assert.ok(out.package.compliance.warnings.some(w => w.includes('Legacy')));
  await assert.rejects(run({ platform_copy:{ ...asset('木梳'), missingInformation:[...missingInformation,'超限'] } },
    { outputProfile:'legacy' }), {code:'INVALID_MODEL_OUTPUT'});
});
test('a valid ID does not authorize a fabricated price, SKU, stock or delivery', async () => {
  for (const caption of ['礼盒款999元','999','￥９９９','SKU: ABC-12','库存99件','现货','全国包邮','24小时内发货']) {
    await assert.rejects(run({ platform_copy:{ ...content, caption } }), {code:'UNSUPPORTED_FACT_CLAIM'});
  }
});
test('fact checks apply to each stage, not just the caption', async () => {
  const bad = '礼盒款999元';
  const replies = Object.fromEntries(replyTopics.map(t => [t, asset(t === 'price' ? bad : '')]));
  for (const overrides of [
    {brief:{objective:bad, audienceHypothesis:'人群', contentAngle:'送礼', sourceFactIds:['product-story'], missingInformation:[]}},
    {platform_copy:{...content, decodedTradeTerms:[{term:'礼盒', explanation:bad, sourceFactIds:['product-story']}]}},
    {customer_replies:replies},
    {compliance:{assets:[{id:'platformCopy',audit:{},rewrites:[{ruleId:'fact_consistency',...asset(bad)}]}]}}
  ]) await assert.rejects(run(overrides), {code:'UNSUPPORTED_FACT_CLAIM'});
});
test('only the cited fact can support a protected clause', async () => {
  const input = {productFacts:[{id:'shipping',text:'付款后48小时内发货'}]};
  const copy = {...content, communityPost:'付款后48小时内发货'};
  await assert.rejects(run({platform_copy:copy}, input), {code:'UNSUPPORTED_FACT_CLAIM'});
  await run({platform_copy:{...copy,sourceFactIds:['product-story','shipping']}},input);
});

test('script labels preserve the exact quoted SKU and price', async () => {
  await run({platform_copy:{...content,shortVideoScript:'口播：礼盒款69元。'}});
  for (const caption of ['口播：礼盒款999元','原价：礼盒款69元','旁白：单梳款69元']) {
    await assert.rejects(run({platform_copy:{...content,caption}}),{code:'UNSUPPORTED_FACT_CLAIM'});
  }
});

test('a brief may name the price field but cannot assign an unsupported value',async()=>{
  const brief={objective:'介绍款式与价格',audienceHypothesis:'礼品买家',contentAngle:'展示礼盒',sourceFactIds:['product-story'],missingInformation:[]};
  await run({brief});
  await assert.rejects(run({brief:{...brief,objective:'介绍价格999元'}}),{code:'UNSUPPORTED_FACT_CLAIM'});
});

test('a customer referral cannot hide a stock promise',async()=>{
  await run({platform_copy:{...content,caption:'库存请向客服咨询。'}});
  for (const caption of ['库存充足请向客服咨询','库存99件请向客服咨询','现货，库存请向客服咨询']) {
    await assert.rejects(run({platform_copy:{...content,caption}}),{code:'UNSUPPORTED_FACT_CLAIM'});
  }
});

test('only documented reply gaps receive clarification and still require seller information',async()=>{
  const replies=Object.fromEntries(replyTopics.map(topic=>[topic,asset('木梳')]));
  const blank=await run({customer_replies:{...replies,stock:asset('',[])}});
  assert.equal(blank.package.compliance.outcome,'blocked');
  const output=await run({customer_replies:{...replies,stock:{...asset('',[]),missingInformation:['余量未知']}}});
  assert.equal(output.package.compliance.outcome,'needs_review');
  assert.deepEqual(output.package.customerReplies.stock.missingInformation,['余量未知']);
  assert.match(output.package.customerReplies.stock.text,/？$/);
  const {decideApproval}=await import('../dist/features/agents/campaign/approval.js');
  for(const result of [blank,output]) assert.throws(()=>decideApproval(result,'approved','checked'),{code:'APPROVAL_BLOCKED'});
});
