import { comb, combTrends } from "@/lib/comb.fixture";
import { mockCampaign } from "@/lib/mock-campaign";
import { intents, type Brief } from "@/features/campaign/brief";

export function draft(brief: Brief) {
  const intent = brief.intent ?? intents[0];
  const campaign = mockCampaign(
    comb,
    combTrends,
    brief.trendBriefId,
    brief.channel,
    crypto.randomUUID(),
    intent,
  );
  return {
    intent,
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
