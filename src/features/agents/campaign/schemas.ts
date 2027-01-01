import type { Audit, JsonSchema } from './types.js';
import { contentFields, replyTopics } from './campaignOutput.js';
import { assertSchema } from './schema-validation.js';
import { insightsSchema } from './insights.js';
export { assertSchema } from './schema-validation.js';

const text = (maxLength = 4000): JsonSchema => ({ type: 'string', maxLength });
const visibleText = (max: number): JsonSchema => ({ ...text(max), minLength: 1, pattern: '[^\\s\\u200B-\\u200F\\u2060\\uFEFF]' });
const list = (items: JsonSchema, maxItems = 80): JsonSchema => ({ type: 'array', items, maxItems });
const object = (properties: Record<string, JsonSchema>, required = Object.keys(properties)): JsonSchema => ({
  type: 'object', properties, required, additionalProperties: false
});
const variantSchema = object({ version: { type: 'string', enum: ['A', 'B'] }, angle: { ...text(1000), minLength: 1 } });
const profileSchema: JsonSchema = { type: 'string', enum: ['legacy', 'complete'] };
const assignedTrackingAssetsSchema = object({
  uniqueUrl: { ...text(2000), minLength: 1 }, qrCode: { ...text(2000), minLength: 1 },
  promoCode: { ...text(160), minLength: 1 }, dmKeyword: { ...text(180), minLength: 1 }
});
export const campaignInputSchema = object({
  productStory: { ...text(300), minLength: 1 },
  platform: { ...text(80), minLength: 1 }, market: text(40), locale: text(40),
  productFacts: list(object({ id: { ...text(100), minLength: 1 }, text: { ...text(2000), minLength: 1 } })),
  tracking: object({ campaignId: text(100), destinationUrl: text(2000), codePrefix: text(40), assets: assignedTrackingAssetsSchema }, ['campaignId', 'destinationUrl']),
  outputProfile: profileSchema, brandTone: text(1000), claimsToAvoid: list({ ...text(200), minLength: 1 }),
  campaignGoal: text(1000), variant: variantSchema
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
export const complianceFlagSchema = object({
  assetId: text(100), rule: text(100), riskLevel: { type: 'string', enum: ['low', 'medium', 'high_requires_native_review'] },
  safeRewrite: text(20000), sourceFactIds: list(text(100)),
  rewriteStatus: { type: 'string', enum: ['not_provided', 'needs_review', 'blocked'] },
  rewriteChecks: validationSchema.properties!.checks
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
// Complete mode has one model call for all text slots, not one model per slot.
export const platformContentSchema = object({
  ...Object.fromEntries(contentFields.map(field => [field, text(20000)])),
  sourceFactIds: list(text(100)), missingInformation: list(text()),
  decodedTradeTerms: list(object({ term: visibleText(100), explanation: visibleText(4000), sourceFactIds: list(text(100)) }), 20)
});
export const platformCopySchema = object({ ...platformContentSchema.properties!, text: text(20000) });
export const repliesSchema = object(Object.fromEntries(replyTopics.map(topic => [topic, copyAssetSchema])));
export const complianceAuditSchema = object({
  assets: list(object({ id: text(100), audit: auditSchema,
    rewrites: list(object({ ruleId: text(100), ...copyAssetSchema.properties! }), 20)
  }, ['id', 'audit']), 30)
});
export const trackingSchema = object({
  status: { type: 'string', enum: ['ready', 'needs_configuration'] }, campaignId: text(100), url: text(20000),
  utm: object({ source: text(80), medium: text(100), campaign: text(100) }),
  suggestedEvents: list(text(100)), missingInformation: list(text()),
  uniqueUrl: text(20000), qrCode: text(20000), promoCode: text(160), dmKeyword: text(180), utmUrl: text(20000)
});
const mode = { type: 'string', enum: ['fixture', 'live'] } satisfies JsonSchema;
export const campaignOutputSchema = object({
  status: { type: 'string', enum: ['needs_approval'] }, caption: text(20000),
  outputProfile: profileSchema, variant: variantSchema,
  platform: text(80), market: text(40), locale: text(40), mode,
  socialAnalysis: socialAnalysisSchema,
  provenance: object({ generation: mode, social: { type: 'string', enum: ['fixture', 'live', 'unavailable'] } }),
  playbook: playbookSchema,
  package: object({
    brief: briefSchema, platformCopy: platformCopySchema, customerReplies: repliesSchema,
    compliance: object({
      outcome: { type: 'string', enum: ['needs_review', 'blocked'] },
      assets: list(object({ id: text(100), validation: validationSchema }), 30),
      warnings: list(text()), flags: list(complianceFlagSchema, 3000)
    }),
    tracking: trackingSchema
  }),
  trace: list(object({
    stage: { type: 'string', enum: ['social_fetch', 'brief', 'platform_copy', 'customer_replies', 'compliance', 'tracking'] },
    kind: { type: 'string', enum: ['model', 'external_api', 'code'] }, durationMs: { type: 'integer', minimum: 0 }
  }), 6)
}, ['status', 'caption', 'outputProfile', 'platform', 'market', 'locale', 'mode', 'socialAnalysis', 'provenance', 'playbook', 'package', 'trace']);
