import type { Draft } from "@/features/agents/mock";
import { comb } from "@/lib/comb.fixture";
import { intents, readBrief, type Brief } from "./brief";

function text(value: unknown) {
  return typeof value === "string" && !!value.trim();
}

export function isDraft(value: unknown, brief: Brief): value is Draft {
  const data = value as Draft;
  return (
    data?.mock === true &&
    data.status === "needs_approval" &&
    text(data.campaignId) &&
    data.input?.channel === brief.channel &&
    data.input.targetMarket === brief.targetMarket &&
    data.input.trendBriefId === brief.trendBriefId &&
    data.input.productStory === comb.productStory &&
    data.input.price === comb.price &&
    data.intent === (brief.intent ?? intents[0]) &&
    Array.isArray(data.variants) &&
    data.variants.length === 2 &&
    data.variants.every((v, i) => {
      const o = v?.output;
      return (
        v?.version === (i === 0 ? "A" : "B") &&
        text(o?.caption) &&
        text(o.shortVideoScript) &&
        text(o.communityPost) &&
        text(o.landingPageCopy) &&
        text(o.trackingAssets?.promoCode) &&
        text(o.trackingAssets.dmKeyword) &&
        text(o.trackingAssets.uniqueUrl) &&
        text(o.dmReplyTemplates?.price) &&
        text(o.dmReplyTemplates.stock) &&
        text(o.dmReplyTemplates.shipping) &&
        text(o.dmReplyTemplates.authenticity) &&
        Array.isArray(o.complianceFlags) &&
        o.complianceFlags.every((f) => text(f?.rule) && text(f.safeRewrite))
      );
    })
  );
}

export function readDraft() {
  try {
    const brief = readBrief();
    const data = JSON.parse(sessionStorage.getItem("campaign") ?? "null");
    return brief && isDraft(data, brief) ? data : null;
  } catch {
    return null;
  }
}
