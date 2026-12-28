import { comb, combTrends } from "@/lib/comb.fixture";
import type { Channel, CampaignInput } from "@/lib/contracts";

export const channels = {
  XHS: "小红书",
  DOUYIN: "抖音",
  KUAISHOU: "快手",
} satisfies Record<Channel, string>;
export const trendId = "demo-comb";
export const trend = combTrends[trendId];
export type Brief = Pick<
  CampaignInput,
  "productStory" | "targetMarket" | "channel" | "trendBriefId"
>;
export const initialBrief: Brief = {
  productStory: comb.productStory,
  targetMarket: trend.targetMarket,
  channel: "XHS",
  trendBriefId: trendId,
};

export function isBrief(value: unknown): value is Brief {
  if (!value || typeof value !== "object") return false;
  const b = value as Partial<Brief>;
  return (
    typeof b.productStory === "string" &&
    !!b.productStory.trim() &&
    b.productStory.length <= 300 &&
    b.targetMarket === trend.targetMarket &&
    b.trendBriefId === trendId &&
    typeof b.channel === "string" &&
    Object.hasOwn(channels, b.channel)
  );
}

export function readBrief(): Brief | null {
  try {
    const data = JSON.parse(sessionStorage.getItem("brief") ?? "null");
    return isBrief(data) ? data : null;
  } catch {
    return null;
  }
}
