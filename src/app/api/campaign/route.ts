import { draft } from "@/features/agents/mock";

export async function POST(request: Request) {
  const input = await request.json().catch(() => null);
  const story = input?.productStory;
  const market = input?.targetMarket;
  if (
    typeof story !== "string" ||
    !story.trim() ||
    story.length > 300 ||
    !["CN_XHS", "CN_DOUYIN", "CN_KUAISHOU"].includes(market)
  ) {
    return Response.json({ error: "Invalid demo brief" }, { status: 400 });
  }
  return Response.json(
    draft({ productStory: story.trim(), targetMarket: market }),
  );
}
