// Complete five-part campaign response, including review diagnostics and provenance.
import type { LLMProvider, ModelStage, Playbook, Validation } from './types.js';
import type { SocialInsights } from './insights.js';
import type { CampaignVariant } from './campaignInput.js';

export type SocialAnalysis = {
  available: boolean; summary: string; reason: string;
  sources: { url: string; observedAt: string }[];
  insights?: SocialInsights;
};
export type StructuredBrief = {
  objective: string; audienceHypothesis: string; contentAngle: string;
  sourceFactIds: string[]; missingInformation: string[];
};
export type CopyAsset = { text: string; sourceFactIds: string[]; missingInformation: string[] };
export const contentFields = ['hook', 'caption', 'shortVideoScript', 'communityPost', 'landingPageCopy'] as const;
export type PlatformContent = Record<typeof contentFields[number], string> & {
  sourceFactIds: string[]; missingInformation: string[];
  decodedTradeTerms: { term: string; explanation: string; sourceFactIds: string[] }[];
};
// text remains an exact alias of caption for existing callers.
export type PlatformCopy = CopyAsset & PlatformContent;
export const replyTopics = ['price', 'stock', 'shipping', 'authenticity', 'afterSales'] as const;
export type CustomerReplies = Record<typeof replyTopics[number], CopyAsset>;
export type Compliance = {
  outcome: 'needs_review' | 'blocked';
  assets: { id: string; validation: Validation }[];
  warnings: string[];
  flags: {
    assetId: string; rule: string; riskLevel: 'low' | 'medium' | 'high_requires_native_review';
    safeRewrite: string; sourceFactIds: string[];
    rewriteStatus: 'not_provided' | 'needs_review' | 'blocked';
    rewriteChecks: Validation['checks'];
  }[];
};
export type TrackingAssets = {
  status: 'ready' | 'needs_configuration'; campaignId: string; url: string;
  utm: { source: string; medium: string; campaign: string };
  suggestedEvents: string[]; missingInformation: string[];
  uniqueUrl: string; qrCode: string; promoCode: string; dmKeyword: string;
  // Separate UTM derivative; empty when unconfigured, never replaces supplied assets.
  utmUrl: string;
};
export type CampaignPackage = {
  brief: StructuredBrief; platformCopy: PlatformCopy; customerReplies: CustomerReplies;
  compliance: Compliance; tracking: TrackingAssets;
};
export type CampaignOutput = {
  status: 'needs_approval'; caption: string;
  outputProfile: 'legacy' | 'complete'; variant?: CampaignVariant;
  platform: string; market: string; locale: string; mode: LLMProvider['mode'];
  socialAnalysis: SocialAnalysis;
  provenance: { generation: LLMProvider['mode']; social: LLMProvider['mode'] | 'unavailable' };
  playbook: { id: string; version: string; status: Playbook['status'] };
  package: CampaignPackage;
  trace: { stage: ModelStage | 'social_fetch' | 'tracking'; kind: 'model' | 'external_api' | 'code'; durationMs: number }[];
};
