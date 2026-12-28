import { sampleResults } from "@/features/tracking/sample";
export function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("campaignId");
  const results = id && sampleResults(id);
  if (!results)
    return Response.json(
      { error: "Invalid demo campaign ID" },
      { status: 400 },
    );
  return Response.json({ mock: true, status: "done", results });
}
