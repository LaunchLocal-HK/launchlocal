import type { TrendBrief } from "./contracts";
import type { DemoProduct } from "./mock-campaign";

// Fictional demo from PRs #3 and #7. The selected offer is the daily edition.
export const comb = {
  productStory: "石榴花纹螺钿装饰实木梳（日常款）",
  productFacts: [
    "实木梳身，表面镶嵌贝壳装饰，天然木纹与光泽各有不同",
    "宽齿、圆润齿尖，约 18 × 5 厘米，日常款采用简约包装",
    "保养时用干布或微湿软布擦拭，避免长时间浸泡",
    "石榴花纹寓意多子多福、生活红火",
    "礼盒款 69 元，附礼盒和寓意卡；梳镜套装 99 元，含木梳和手持镜",
  ],
  price: 39,
  claimsToAvoid: ["大师全手工制作", "保证防脱发"],
  stock: "库存以商品页实时显示为准，下单前可以私信确认。",
  shipping:
    "中国大陆仓付款后 48 小时内发货，节假日顺延。通常预计 2–5 天送达，偏远地区预计 5–7 天。满 69 元包邮，否则运费 8 元，偏远地区按平台规则。",
  authenticity: "梳身为天然实木，表面有贝壳镶嵌装饰，可私信查看细节。",
  trackingCodePrefix: "COMB",
} satisfies DemoProduct;

// Keyed externally so the brief keeps the exact §4.1 field set.
export const combTrends = {
  "demo-comb": {
    wedgeCategory: "生活方式与手工艺",
    targetMarket: "CN_MAINLAND",
    trendHook: "日常自用与节日送礼",
    publicSource: "Mock only — fictional trend, no observed market data",
    capturedDate: "2026-12-28",
    confidenceLevel: "low",
  },
} satisfies Record<string, TrendBrief>;
