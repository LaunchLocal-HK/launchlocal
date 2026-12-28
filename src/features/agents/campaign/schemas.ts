import type { Audit, JsonSchema } from './types.js';
import { replyTopics } from './campaignOutput.js';
import { assertSchema } from './schema-validation.js';
import { insightsSchema } from './insights.js';
export { assertSchema } from './schema-validation.js';

const text = (maxLength = 4000): JsonSchema => ({ type: 'string', maxLength });
const list = (items: JsonSchema, maxItems = 80): JsonSchema => ({ type: 'array', items, maxItems });
const object = (properties: Record<string, JsonSchema>, required = Object.keys(properties)): JsonSchema => ({
  type: 'object', properties, required, additionalProperties: false
});
export const campaignInputSchema = object({
  productStory: { ...text(300), minLength: 1 },
  platform: { ...text(80), minLength: 1 }, market: text(40), locale: text(40),
  productFacts: list(object({ id: { ...text(100), minLength: 1 }, text: { ...text(2000), minLength: 1 } })),
  tracking: object({ campaignId: text(100), destinationUrl: text(2000) })
}, ['productStory', 'platform']);
export const auditSchema = object({
  checklistResults: list(object({
    id: text(100), status: { type: 'string', enum: ['pass', 'fail', 'not_assessed'] },
    evidence: text(20000), note: text()
  }, ['id', 'status']))
}, []);
export function readAudit(raw: unknown): Audit {
  assertSchema(raw, auditSchema);
  const value = raw as Partial<Audit>;
  return { checklistResults: (value.checklistResults ?? []).map(row => ({ ...row, evidence: row.evidence ?? '', note: row.note ?? '' })) };
}
const playbookSchema = object({ id: text(80), version: text(100), status: { type: 'string', enum: ['draft', 'ready'] } });
const validationSchema = object({
  outcome: { type: 'string', enum: ['needs_review', 'blocked'] },
  checks: list(object({
    id: text(100), status: { type: 'string', enum: ['pass', 'fail', 'not_assessed'] },
    severity: { type: 'string', enum: ['error', 'warning'] }, evidence: text(20000), note: text()
  })),
  warnings: list(text())
});
export const socialAnalysisSchema = object({
  available: { type: 'boolean' }, summary: text(12000), reason: text(),
  sources: list(object({ url: text(2000), observedAt: text(100) })), insights: insightsSchema
}, ['available', 'summary', 'reason', 'sources']);
export const briefSchema = object({
  objective: text(), audienceHypothesis: text(), contentAngle: text(),
  sourceFactIds: list(text(100)), missingInformation: list(text())
});
export const copyAssetSchema = object({
  text: text(20000), sourceFactIds: list(text(100)), missingInformation: list(text())
});
export const repliesSchema = object(Object.fromEntries(replyTopics.map(topic => [topic, copyAssetSchema])));
export const complianceAuditSchema = object({
  assets: list(object({ id: text(100), audit: auditSchema }), 6)
});
export const trackingSchema = object({
  status: { type: 'string', enum: ['ready', 'needs_configuration'] }, campaignId: text(100), url: text(20000),
  utm: object({ source: text(80), medium: text(100), campaign: text(100) }),
  suggestedEvents: list(text(100)), missingInformation: list(text())
});
const mode = { type: 'string', enum: ['fixture', 'live'] } satisfies JsonSchema;
export const campaignOutputSchema = object({
  status: { type: 'string', enum: ['needs_approval'] }, caption: text(20000),
  platform: text(80), market: text(40), locale: text(40), mode,
  socialAnalysis: socialAnalysisSchema,
  provenance: object({ generation: mode, social: { type: 'string', enum: ['fixture', 'live', 'unavailable'] } }),
  playbook: playbookSchema,
  package: object({
    brief: briefSchema, platformCopy: copyAssetSchema, customerReplies: repliesSchema,
    compliance: object({
      outcome: { type: 'string', enum: ['needs_review', 'blocked'] },
      assets: list(object({ id: text(100), validation: validationSchema }), 6),
      warnings: list(text())
    }),
    tracking: trackingSchema
  }),
  trace: list(object({
    stage: { type: 'string', enum: ['social_fetch', 'brief', 'platform_copy', 'customer_replies', 'compliance', 'tracking'] },
    kind: { type: 'string', enum: ['model', 'external_api', 'code'] }, durationMs: { type: 'integer', minimum: 0 }
  }), 6)
});
