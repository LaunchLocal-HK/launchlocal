// Workflow v2 §4.1. Market and channel are separate even when a source combines them.
export type Channel = "XHS" | "DOUYIN" | "KUAISHOU";
export type Version = "A" | "B";

export type TrendBrief = {
  wedgeCategory: string;
  targetMarket: string;
  trendHook: string;
  publicSource: string;
  capturedDate: string; // YYYY-MM-DD
  confidenceLevel: "low" | "medium" | "high";
};

export type CampaignInput = {
  productStory: string;
  productFacts: string[];
  price: number; // CNY per unit for the selected mainland demo offer
  targetMarket: string;
  language: string;
  channel: Channel;
  brandTone: string;
  claimsToAvoid: string[];
  trendBriefId: string;
  trackingCodePrefix: string;
};

export type CampaignOutput = {
  hook: string;
  shortVideoScript: string;
  caption: string;
  communityPost: string;
  landingPageCopy: string;
  dmReplyTemplates: {
    price: string;
    stock: string;
    shipping: string;
    authenticity: string;
  };
  decodedTradeTerms: { term: string; explanation: string }[];
  complianceFlags: {
    rule: string;
    riskLevel: "low" | "medium" | "high_requires_native_review";
    safeRewrite: string;
  }[];
  trackingAssets: {
    uniqueUrl: string;
    qrCode: string; // Payload to encode, not an image
    promoCode: string;
    dmKeyword: string;
  };
};

export type TrackingResult = {
  campaignId: string;
  version: Version;
  market: string;
  channel: Channel;
  qualifiedEnquiries: number;
  codeAttributedSales: number; // Count of attributed orders
  prepTimeMinutes: number;
  nativeNaturalnessScore: number | null;
  estimatedROI: number | null; // Ratio: 0.2 means 20%. null means unmeasured.
  lastUpdated: string; // ISO 8601
};

export type AgentStatus =
  "queued" | "running" | "needs_approval" | "done" | "failed";
