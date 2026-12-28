import { draft } from "@/features/agents/mock";
import { isBrief } from "@/features/campaign/brief";

export async function POST(request: Request) {
  const brief = await request.json().catch(() => null);
  if (!isBrief(brief))
    return Response.json({ error: "Invalid demo brief" }, { status: 400 });
  return Response.json(draft(brief));
}
