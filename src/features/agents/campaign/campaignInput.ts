// Local five-part campaign contract; not yet adapted to the team repository's contracts.ts.
export type Fact = { id: string; text: string };
export type TrackingInput = { campaignId: string; destinationUrl: string };
export type CampaignInput = {
  productStory: string;
  platform: string;
  market?: string;
  locale?: string;
  productFacts?: Fact[];
  tracking?: TrackingInput;
};
export type NormalizedInput = {
  productStory: string; platform: string; market: string; locale: string; productFacts: Fact[];
};
