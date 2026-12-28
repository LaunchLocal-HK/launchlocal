import type { Brief } from "@/features/campaign/brief";

const captions: Record<Brief["targetMarket"], (story: string) => string> = {
  // Xiaohongshu: discovery, aesthetics, meaning and lifestyle.
  CN_XHS: (story) =>
    `把日常用品做得有文化感｜${story}。石榴花寓意多子多福、日子紅火，適合自用，也適合送禮。日常款39元，禮盒款69元，滿69元包郵。`,
  // Douyin: a clear opening hook, visible effect and a direct next step.
  CN_DOUYIN: (story) =>
    `先看光線下的貝殼光澤｜${story}。寬齒設計，日常梳髮更順手。日常款39元，禮盒款69元，滿69元包郵，點商品卡了解詳情。`,
  // Kuaishou: practical value, price clarity, trust and gifting to elders.
  CN_KUAISHOU: (story) =>
    `實用又好看的日常梳｜${story}。價格講清楚：日常款39元，禮盒款69元，梳鏡套裝99元，滿69元包郵。送長輩或自用都可以先看詳情。`,
};

export function draft({ productStory, targetMarket }: Brief) {
  return {
    status: "needs_approval",
    caption: captions[targetMarket](productStory),
  };
}
