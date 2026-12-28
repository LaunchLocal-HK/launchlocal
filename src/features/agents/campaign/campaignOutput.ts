// Complete five-part campaign response, including review diagnostics and provenance.
import type { LLMProvider, ModelStage, Playbook, Validation } from './types.js';
import type { SocialInsights } from './insights.js';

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
export const replyTopics = ['price', 'stock', 'shipping', 'authenticity', 'afterSales'] as const;
export type CustomerReplies = Record<typeof replyTopics[number], CopyAsset>;
export type Compliance = {
  outcome: 'needs_review' | 'blocked';
  assets: { id: string; validation: Validation }[];
  warnings: string[];
};
export type TrackingAssets = {
  status: 'ready' | 'needs_configuration'; campaignId: string; url: string;
  utm: { source: string; medium: string; campaign: string };
  suggestedEvents: string[]; missingInformation: string[];
};
export type CampaignPackage = {
  brief: StructuredBrief; platformCopy: CopyAsset; customerReplies: CustomerReplies;
  compliance: Compliance; tracking: TrackingAssets;
};
export type CampaignOutput = {
  status: 'needs_approval'; caption: string;
  platform: string; market: string; locale: string; mode: LLMProvider['mode'];
  socialAnalysis: SocialAnalysis;
  provenance: { generation: LLMProvider['mode']; social: LLMProvider['mode'] | 'unavailable' };
  playbook: { id: string; version: string; status: Playbook['status'] };
  package: CampaignPackage;
  trace: { stage: ModelStage | 'social_fetch' | 'tracking'; kind: 'model' | 'external_api' | 'code'; durationMs: number }[];
};
