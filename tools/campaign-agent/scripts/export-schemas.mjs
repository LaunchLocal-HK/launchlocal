import { mkdirSync, writeFileSync } from 'node:fs';
import { campaignInputSchema, campaignOutputSchema, socialAnalysisSchema, briefSchema, platformContentSchema, repliesSchema, complianceAuditSchema } from '../dist/features/agents/campaign/schemas.js';
import { playbooks } from '../dist/features/agents/playbooks/index.js';
import { insightsSchema } from '../dist/features/agents/campaign/insights.js';
const input = structuredClone(campaignInputSchema);
input.properties.platform.enum = Object.keys(playbooks);
mkdirSync('schemas', { recursive: true });
const schemas = { campaignInput: input, campaignOutput: campaignOutputSchema, 'social-insights': insightsSchema, 'social-analysis': socialAnalysisSchema,
  brief: briefSchema, copy: platformContentSchema, replies: repliesSchema, 'compliance-audit': complianceAuditSchema };
for (const [name, schema] of Object.entries(schemas))
  writeFileSync(`schemas/${name}.schema.json`, JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', ...schema }, null, 2) + '\n');
console.log('Exported 8 current schemas. No external provider calls.');
