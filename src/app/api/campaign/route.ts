import { offlineCampaign } from "@/features/protocol/offline-campaign";
import { draft } from "@/features/agents/mock";
import { comb } from "@/lib/comb.fixture";
import {
  channels,
  initialBrief,
  intents,
  isBrief,
} from "@/features/campaign/brief";

export async function POST(request: Request) {
  const brief = await request.json().catch(() => null);
  if (!isBrief(brief))
    return Response.json({ error: "Invalid demo brief" }, { status: 400 });
  try {
    return Response.json(await offlineCampaign(draft(brief), request.signal));
  } catch {
    return Response.json({ error: "Offline generation failed" }, { status: 422 });
  }
}

// Public demo data only. Never return merchant or session data here.
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  if (params.size) {
    const channel = params.get("channel");
    const intent = params.get("intent");
    const brief = { ...initialBrief, channel, intent };
    if (!isBrief(brief))
      return Response.json({ error: "Invalid preview" }, { status: 400 });
    const { status, variants } = draft(brief);
    return Response.json({
      mock: true,
      status,
      channel,
      intent,
      variants: variants.map(({ version, output }) => ({
        version,
        caption: output.caption,
        replies: output.dmReplyTemplates,
        checklist: output.complianceFlags,
      })),
    });
  }
  return Response.json({
    mock: true,
    product: comb,
    brief: initialBrief,
    channels,
    intents,
  });
}
