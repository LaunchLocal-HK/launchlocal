// Demo subset pending team contract approval.
export type Brief = { productStory: string; targetMarket: "TW" | "XHS" };

export function readBrief(): Brief | null {
  try {
    const data = JSON.parse(sessionStorage.getItem("brief") ?? "null");
    if (
      typeof data?.productStory === "string" &&
      data.productStory.trim() &&
      data.productStory.length <= 300 &&
      (data.targetMarket === "TW" || data.targetMarket === "XHS")
    ) {
      return { productStory: data.productStory, targetMarket: data.targetMarket };
    }
  } catch {
    // Storage may be disabled or contain an unreadable draft.
  }
  return null;
}
