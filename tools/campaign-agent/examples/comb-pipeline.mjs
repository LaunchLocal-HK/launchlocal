// Fixed synthetic inputs only. No user paths, production reports or social credentials.
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createZxkol } from '../scripts/lib/zxkol.mjs';
import { createResultsMemory } from '../scripts/lib/results-memory.mjs';
import { createServerOpenAI } from '../scripts/lib/openai-transport.mjs';
import { normalizeZxkol } from '../dist/features/agents/campaign/zxkol-normalizer.js';
import { prepareSocialBatch, reviewSocialInput, reviewSocialAnalysis, createAnalyzedSocialProvider,
  createSharedOpenAIProviders, runCampaign } from '../dist/features/agents/campaign/index.js';
import manifest from './social/raw/xiaohongshu/manifest.json' with {type:'json'};
import input from './xiaohongshu/campaignInput.json' with {type:'json'};
import { fixtureProvider } from './xiaohongshu/fixture-provider.mjs';

const live = process.argv[2] === '--live-model';
if (process.argv.length !== (live ? 3 : 2)) throw Error('Only --live-model is supported.');
const call = createZxkol({SOCIAL_ANALYSIS_BASE_URL:'https://zxkol.com/api/v1/zxkol',SOCIAL_ANALYSIS_API_KEY:'synthetic'},
  async url => Response.json({ok:true,data:url.pathname.endsWith('/search')
    ? [{note:{id:'p1',title:'给朋友挑木梳礼盒，先看哪些细节？',desc:'从图案和礼盒内容说起。'}}]
    : {comments:[{id:'c1',text:'礼盒里有卡片吗？'}]}}));
const posts = normalizeZxkol((await call(input.platform,'search','木梳')).data,manifest,'post');
const comments = normalizeZxkol((await call(input.platform,'comments/list',posts[0].sourceId)).data,manifest,'comment','p1');
comments[0].authorRole = 'consumer'; // Authored fixture role only.
const now = ()=>'2026-12-29T11:00:00Z';
const batch = prepareSocialBatch(manifest,[...posts,...comments],['p1','c1'],now());
const review = {reviewer:'synthetic-reviewer',note:'仅模拟合成样本审核'};
const prepared = reviewSocialInput(batch,{...review,privacyChecked:true,relevanceChecked:true},now());
const fixture = fixtureProvider();
const shared = live ? createServerOpenAI() : createSharedOpenAIProviders({model:'offline',mode:'fixture',
  transport:async request=>request.stage==='social_analysis' ? {observations:[
    {id:'q1',field:'customer_questions',text:'礼盒是否含卡片？',evidenceIds:[prepared.evidence.find(e=>e.kind==='comment').evidenceId]}
  ],limitations:['合成样本']} : fixture.complete(request)});
await mkdir('.local',{recursive:true,mode:0o700});
const dir = await mkdtemp('.local/comb-synthetic-');
console.log(dir);
const report = await shared.analyze(prepared,{reportId:'comb-test',now});
if (report.status !== 'ready') throw Error(report.error);
const reviewed = reviewSocialAnalysis(report,{...review,revisionId:'comb-review',decisions:report.response.observations.map(o=>({
  observationId:o.id,decision:'accepted',note:review.note}))},now());
await writeFile(join(dir,'synthetic-report.json'),JSON.stringify(reviewed,null,2),{mode:0o600});
const social = createAnalyzedSocialProvider({report:reviewed,expectedScope:manifest.scope,mode:'fixture',now});
const output = await runCampaign(input,{social,llm:shared.llm,requireSocial:true});
const record = await createResultsMemory(dir).save(output,{analysisReport:reviewed});
console.log({synthetic:true,model:report.model,observations:report.response.observations.length,
  social:output.socialAnalysis.available,outcome:record.checks.outcome,approval:record.approval.status,file:join(dir,record.id+'.json')});
