// Local five-part campaign contract; not yet adapted to the team repository's contracts.ts.
export type Fact = { id: string; text: string };
export type CampaignVariant = { version: 'A' | 'B'; angle: string };
// Supplied by the trusted Runtime/tracking module, never by the LLM.
export type AssignedTrackingAssets = { uniqueUrl: string; qrCode: string; promoCode: string; dmKeyword: string };
export type TrackingInput = {
  campaignId: string; destinationUrl: string; codePrefix?: string;
  assets?: AssignedTrackingAssets;
};
export type CampaignInput = {
  productStory: string;
  platform: string;
  market?: string;
  locale?: string;
  productFacts?: Fact[];
  tracking?: TrackingInput;
  // Omitted preserves the PR #12 caption-only provider contract.
  outputProfile?: 'legacy' | 'complete';
  brandTone?: string;
  claimsToAvoid?: string[];
  campaignGoal?: string;
  variant?: CampaignVariant;
};
export type NormalizedInput = {
  productStory: string; platform: string; market: string; locale: string; productFacts: Fact[];
  outputProfile: 'legacy' | 'complete'; brandTone: string; claimsToAvoid: string[]; campaignGoal: string;
  variant?: CampaignVariant;
};
