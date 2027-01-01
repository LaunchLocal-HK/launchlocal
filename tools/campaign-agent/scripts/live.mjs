import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { createResultsMemory } from './lib/results-memory.mjs';
import { createZxkol } from './lib/zxkol.mjs';
import { createServerOpenAI } from './lib/openai-transport.mjs';
import { diagnoseCheck } from './lib/check-diagnostics.mjs';
import { collectSocialData } from '../dist/features/agents/campaign/social-pipeline.js';
import { runCampaign } from '../dist/features/agents/campaign/workflow.js';
import { localSocial } from './lib/campaign-runtime.mjs';
import { readSocialJson, readPreparedSnapshot, saveAnalysisBundle, readAnalysisBundle } from './lib/social-analysis-files.mjs';

const save = (file,data) => writeFile(file, JSON.stringify(data,null,2)+'\n',{flag:'wx',mode:0o600});
async function main([command, ...args]) {
  const env = process.env;
  const live = args.at(-1) === '--live';
  if (live) args.pop();
  if (command === 'check' && !live) {
    createServerOpenAI();
    return {configured:true, network:false};
  }
  if (command === 'pin' && args.length === 2) {
    const report = await readAnalysisBundle(...args);
    if (report.review.status !== 'approved' || report.mode !== 'live') throw Error();
    const path = join(args[0],'reports',args[1],'analysis-report.json');
    const bytes = await readFile(path);
    if (JSON.stringify(JSON.parse(bytes)) !== JSON.stringify(report)) throw Error();
    const {tenantId,taskId,category} = report.prepared.manifest.scope;
    return {SOCIAL_REVIEWED_REPORT:path,SOCIAL_REPORT_SHA256:createHash('sha256').update(bytes).digest('hex'),
      SOCIAL_TENANT_ID:tenantId,SOCIAL_TASK_ID:taskId,SOCIAL_CATEGORY:category};
  }
  if (!live) throw Error();
  if (command === 'collect' && args.length === 2) {
    if (env.SOCIAL_ANALYSIS_MODE !== 'external_api' || env.SOCIAL_ANALYSIS_DATA_MODE !== 'live') throw Error();
    const result = await collectSocialData(await readSocialJson(args[0]),args[1],createZxkol(env),{
      maxRequests:Number(env.SOCIAL_MAX_REQUESTS || 4), details:env.SOCIAL_INCLUDE_DETAILS === 'true'
    });
    const {manifest,records,requests,failures,available} = result;
    if (!available) return {available,requests,failures};
    await mkdir('.local/zxkol',{recursive:true,mode:0o700});
    const dir = join('.local/zxkol',randomUUID());
    await mkdir(dir,{mode:0o700});
    await save(join(dir,'manifest.json'),manifest);
    await save(join(dir,'records.json'),records);
    await save(join(dir,'selection.json'),records.map(r=>r.sourceId));
    return {dir,requests,failures,records:records.length,status:'pending_input_review'};
  }
  const shared = createServerOpenAI();
  if (command === 'check' && !args.length) {
    return shared.checkConnection();
  }
  if (command === 'analyze' && args.length === 1) {
    const prepared = await readPreparedSnapshot(args[0]);
    if (prepared.manifest.sourceType !== 'authorized_sample' || prepared.manifest.source !== 'zxkol') throw Error();
    const report = await shared.analyze(prepared,{reportId:randomUUID()});
    if (report.status !== 'ready') {process.exitCode=1;return {status:report.status,error:report.error};}
    return {reportId:report.reportId,dir:await saveAnalysisBundle(args[0],report),review:'pending'};
  }
  if (command === 'full' && args.length === 3) {
    const [inputPath,batch,revision] = args;
    const report = await readAnalysisBundle(batch,revision);
    const path = join(batch,'reports',revision,'analysis-report.json');
    const bytes = await readFile(path);
    if (JSON.stringify(JSON.parse(bytes)) !== JSON.stringify(report)) throw Error();
    const social = await localSocial({...env,SOCIAL_REVIEWED_REPORT:path,
      SOCIAL_REPORT_SHA256:createHash('sha256').update(bytes).digest('hex')});
    const output = await runCampaign(await readSocialJson(inputPath),{llm:shared.llm,social,requireSocial:true});
    const record = await createResultsMemory('.local/results').save(output,{analysisReport:report});
    return {file:join('.local/results',record.id+'.json'),social:true,approval:record.approval.status,
      outcome:record.checks.outcome};
  }
  if (command === 'campaign' && args.length === 1) {
    const output = await runCampaign(await readSocialJson(args[0]),{llm:shared.llm,social:await localSocial(env)});
    await mkdir('.local',{recursive:true,mode:0o700});
    const file = join('.local',randomUUID()+'.json');
    await save(file,output);
    return {file,social:output.socialAnalysis.available,outcome:output.package.compliance.outcome};
  }
  throw Error();
}
const started = performance.now();
main(process.argv.slice(2)).then(result=>console.log(JSON.stringify(result,null,2))).catch(error=>{
  if (process.argv[2] === 'check') {
    console.error(JSON.stringify({...diagnoseCheck(error),elapsedMs:Math.round(performance.now()-started)},null,2));
    process.exitCode=1;
    return;
  }
  console.error('Command failed. Check docs/LIVE.md, configuration and review status.',
    ['brief','platform_copy','customer_replies','compliance','social_fetch'].includes(error.stage) ? error.stage : '',
    /^[A-Z_]{3,45}$/.test(error.code) ? error.code : '');
  process.exitCode=1;
});
