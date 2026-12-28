import { comb, combTrends } from "@/lib/comb.fixture";
import { mockCampaign } from "@/lib/mock-campaign";
import type { Brief } from "@/features/campaign/brief";

export function draft(brief: Brief) {
  const product = { ...comb, productStory: brief.productStory.trim() };
  const campaign = mockCampaign(
    product,
    combTrends,
    brief.trendBriefId,
    brief.channel,
    crypto.randomUUID(),
  );
  return {
    mock: true as const,
    status: "needs_approval" as const,
    campaignId: campaign.campaignId,
    input: campaign.input,
    variants: campaign.variants.map(({ version, output }) => ({
      version,
      output,
    })),
  };
}
export type Draft = ReturnType<typeof draft>;
