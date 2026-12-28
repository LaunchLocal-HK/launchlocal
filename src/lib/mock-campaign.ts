import type {
  AgentStatus,
  CampaignInput,
  CampaignOutput,
  Channel,
  TrackingResult,
  TrendBrief,
  Version,
} from "./contracts";

export type DemoProduct = Pick<
  CampaignInput,
  | "productStory"
  | "productFacts"
  | "price"
  | "claimsToAvoid"
  | "trackingCodePrefix"
> &
  Pick<
    CampaignOutput["dmReplyTemplates"],
    "stock" | "shipping" | "authenticity"
  >;

export const mockRun = [
  { status: "queued" },
  { status: "running" },
  { status: "needs_approval" },
  { status: "done" },
] satisfies { status: AgentStatus }[];

export const mockFailure = {
  status: "failed",
  recovery: "生成失败，已保留输入。请重试或返回编辑。",
} satisfies { status: AgentStatus; recovery: string };

const angles = {
  XHS: { A: "日常好物分享", B: "生活里的小细节" },
  DOUYIN: { A: "三秒看亮点", B: "镜头拉近看细节" },
  KUAISHOU: { A: "价格和用法说清楚", B: "实用在哪儿？一起看看" },
};

// Stable demo identifiers, not production IDs. Keep them outside CampaignOutput.
// Example with comb.fixture.ts: mockCampaign(comb, combTrends, "demo-comb", "XHS").
export function mockCampaign(
  product: DemoProduct,
  trends: Record<string, TrendBrief>,
  trendBriefId: string,
  channel: Channel,
  runId?: string,
  intent?: string,
) {
  if (!Object.hasOwn(trends, trendBriefId))
    throw new Error("Unknown trend brief");
  const trend = trends[trendBriefId];
  const campaignId =
    `demo-${product.trackingCodePrefix}-${channel}-${trendBriefId}` +
    (runId ? `-${runId}` : "");
  const input: CampaignInput = {
    productStory: product.productStory,
    productFacts: [...product.productFacts],
    price: product.price,
    targetMarket: trend.targetMarket,
    language: "zh-CN",
    channel,
    brandTone: "亲切、具体",
    claimsToAvoid: [...product.claimsToAvoid],
    trendBriefId,
    trackingCodePrefix: product.trackingCodePrefix,
  };

  function variant(version: Version) {
    const hook = `${angles[channel][version]}｜${intent ?? trend.trendHook}`;
    const caption = `${hook}。${input.productStory}，${input.price} 元。`;
    const uniqueUrl = `https://example.invalid/c/${encodeURIComponent(campaignId)}/${version}`;
    const output: CampaignOutput = {
      hook,
      shortVideoScript: `${hook}。展示${input.productStory}，镜头切到细节。`,
      caption,
      communityPost: `${caption}你最想了解哪个细节？`,
      landingPageCopy: [input.productStory, ...input.productFacts].join("。"),
      dmReplyTemplates: {
        price: `这款售价 ${input.price} 元。`,
        stock: product.stock,
        shipping: product.shipping,
        authenticity: product.authenticity,
      },
      decodedTradeTerms: [
        { term: "寄售", explanation: "商品售出后再按约定结算。" },
      ],
      complianceFlags: input.claimsToAvoid.map((claim) => ({
        rule: `避免未经核实的表述「${claim}」`,
        riskLevel: "high_requires_native_review",
        safeRewrite: input.productFacts[0] ?? input.productStory,
      })),
      trackingAssets: {
        uniqueUrl,
        qrCode: uniqueUrl,
        promoCode: `${campaignId}-${version}`,
        dmKeyword: `${campaignId}-咨询${version}`,
      },
    };
    const tracking: TrackingResult = {
      campaignId,
      version,
      market: input.targetMarket,
      channel,
      qualifiedEnquiries: version === "A" ? 12 : 16,
      codeAttributedSales: version === "A" ? 3 : 4,
      prepTimeMinutes: 8,
      nativeNaturalnessScore: null,
      estimatedROI: null,
      lastUpdated: "2026-12-28T06:00:00Z",
    };
    return { version, output, tracking };
  }

  return {
    mock: true,
    campaignId,
    input,
    variants: [variant("A"), variant("B")],
  };
}
