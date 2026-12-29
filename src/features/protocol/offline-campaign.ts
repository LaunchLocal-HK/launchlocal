import { runCampaign } from "@/features/agents/campaign/workflow";
import type { CampaignInput as AgentInput } from "@/features/agents/campaign/campaignInput";
import type { LLMProvider } from "@/features/agents/campaign/types";
import type { Draft } from "@/features/agents/mock";
import type { CampaignInput, CampaignOutput, Channel } from "@/lib/contracts";

const platforms = {
  XHS: "xiaohongshu",
  DOUYIN: "douyin",
  KUAISHOU: "kuaishou",
} satisfies Record<Channel, string>;

export function toAgentInput(input: CampaignInput, output: CampaignOutput): AgentInput {
  if (input.targetMarket !== "CN_MAINLAND") throw new Error("Unsupported market");
  const { stock, shipping, authenticity } = output.dmReplyTemplates;
  return {
    platform: platforms[input.channel],
    market: "CN",
    locale: input.language,
    productStory: input.productStory,
    productFacts: [
      { id: "selected-price", text: `当前所选款式单价：${input.price} 元` },
      ...input.productFacts.map((text, i) => ({ id: `fact-${i}`, text })),
      { id: "stock", text: stock },
      { id: "shipping", text: shipping },
      { id: "authenticity", text: authenticity },
    ],
  };
}

// Only replay trusted server fixtures. Never use this provider for live requests.
function fixture(output: CampaignOutput, intent: string): LLMProvider {
  const asset = (text: string, ...sourceFactIds: string[]) => ({
    text, sourceFactIds, missingInformation: [],
  });
  const dm = output.dmReplyTemplates;
  return {
    mode: "fixture",
    async complete({ stage }) {
      switch (stage) {
        case "brief":
          return {
            objective: intent,
            audienceHypothesis: `关注${intent}的用户（假设）`,
            contentAngle: output.hook,
            sourceFactIds: ["product-story"],
            missingInformation: [],
          };
        case "platform_copy":
          return asset(output.caption, "product-story", "selected-price");
        case "customer_replies":
          return {
            price: asset(dm.price, "selected-price"),
            stock: asset(dm.stock, "stock"),
            shipping: asset(dm.shipping, "shipping"),
            authenticity: asset(dm.authenticity, "authenticity"),
            afterSales: {
              ...asset("售后政策请向商家确认。"),
              missingInformation: ["售后政策"],
            },
          };
        case "compliance":
          throw new Error("Semantic review is unavailable offline");
      }
    },
  };
}

export async function offlineCampaign(seed: Draft, signal: AbortSignal) {
  const { input, intent } = seed;
  const variants = await Promise.all(seed.variants.map(async ({ version, output }) => {
    const result = await runCampaign({
      ...toAgentInput(input, output),
      tracking: {
        campaignId: `${seed.campaignId}-${version}`,
        destinationUrl: output.trackingAssets.uniqueUrl,
      },
    }, { llm: fixture(output, intent), llmJudge: false }, signal);
    const { brief, platformCopy, customerReplies, compliance, tracking } = result.package;
    const text = [
      brief.contentAngle, platformCopy.text, output.shortVideoScript,
      output.communityPost, output.landingPageCopy,
      ...Object.values(customerReplies).map(reply => reply.text),
    ];
    if (compliance.outcome === "blocked" ||
        input.claimsToAvoid.some(term => term.trim() && text.some(t => t.includes(term))) ||
        tracking.status !== "ready") {
      throw new Error("Invalid offline campaign");
    }
    const { price, stock, shipping, authenticity } = customerReplies;
    return {
      version,
      output: {
        ...output,
        hook: brief.contentAngle,
        caption: platformCopy.text,
        dmReplyTemplates: {
          price: price.text, stock: stock.text,
          shipping: shipping.text, authenticity: authenticity.text,
        },
        trackingAssets: {
          ...output.trackingAssets, uniqueUrl: tracking.url, qrCode: tracking.url,
        },
      } satisfies CampaignOutput,
      agent: {
        mode: result.mode, platform: result.platform, market: result.market,
        socialAvailable: result.socialAnalysis.available,
        stages: result.trace.map(row => row.stage),
        compliance, afterSales: customerReplies.afterSales,
      },
    };
  }));
  return { ...seed, variants };
}
