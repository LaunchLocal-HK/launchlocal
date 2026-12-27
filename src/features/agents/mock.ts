import type { Brief } from "@/features/campaign/brief";

export function draft({ productStory, targetMarket }: Brief) {
  return {
    status: "needs_approval",
    caption:
      targetMarket === "TW"
        ? `來自香港的小店分享｜${productStory}。歡迎私訊了解更多！`
        : `香港小店上新｜${productStory}。想了解更多？欢迎留言！`,
  };
}
