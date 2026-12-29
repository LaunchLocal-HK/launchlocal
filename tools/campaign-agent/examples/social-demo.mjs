import { mkdir, writeFile } from 'node:fs/promises';
import { runCampaign } from '../dist/features/agents/campaign/workflow.js';
import { fixtureProvider, campaignInput } from './xiaohongshu/fixture-provider.mjs';
import { socialFromEnvironment } from '../scripts/lib/social-files.mjs';
import { createResultsMemory } from '../scripts/lib/results-memory.mjs';

const root = '.local/demo-social';
await mkdir(root, { recursive: true });
const memory = createResultsMemory(`${root}/memory`);
for (const [name, file] of [['with-data', 'examples/social/trial-export.fixture.csv'], ['without-data', 'examples/social/no-data.json']]) {
  const llm = fixtureProvider();
  const social = socialFromEnvironment({ SOCIAL_ANALYSIS_MODE: 'trial_file', SOCIAL_ANALYSIS_FILE: file });
  const output = await runCampaign(campaignInput, { llm, social, llmJudge: false });
  const record = await memory.save(output);
  await writeFile(`${root}/${name}.json`, JSON.stringify(output, null, 2) + '\n');
  await writeFile(`${root}/${name}.context.json`, JSON.stringify(llm.calls[0].payload, null, 2) + '\n');
  console.log(`${name}: available=${output.socialAnalysis.available}; generation=fixture; approval=${record.approval.status}; output=${root}/${name}.json`);
}
console.log('Both paths use synthetic/local data and fixed generation responses. Zero real API requests; no automatic approval.');
