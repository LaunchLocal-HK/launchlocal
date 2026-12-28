import { comb, combTrends } from "@/lib/comb.fixture";
import { mockCampaign } from "@/lib/mock-campaign";
import { channels, trendId } from "@/features/campaign/brief";
import type { Channel } from "@/lib/contracts";

// Stateless demo only. No merchant data is stored or returned.
export function sampleResults(id: string) {
  const run = id.slice(-36);
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(run)) return null;
  for (const channel of Object.keys(channels) as Channel[]) {
    const campaign = mockCampaign(comb, combTrends, trendId, channel, run);
    if (campaign.campaignId === id)
      return campaign.variants.map((v) => v.tracking);
  }
  return null;
}
