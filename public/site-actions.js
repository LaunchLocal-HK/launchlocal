// Cognizant loads this module from the manifest. No browser storage or BYOK data.
async function campaign(signal, query = "") {
  const response = await fetch("/api/campaign" + query, {
    signal,
    credentials: "omit",
    redirect: "error",
  });
  if (!response.ok) throw new Error("Campaign preview unavailable");
  const data = await response.json();
  if (data.mock !== true) throw new Error("Expected demo data");
  return data;
}

export function registerActions(actions) {
  actions.register({
    name: "get_demo_product",
    description: "Read the sample product, channels and marketing focuses.",
    effect: "read",
    inputSchema: { type: "object", properties: {} },
    execute: (_, { signal }) => campaign(signal),
  });
  actions.register({
    name: "preview_campaign",
    description:
      "Preview two sample drafts without saving, approving or publishing.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {
        channel: { type: "string", enum: ["XHS", "DOUYIN", "KUAISHOU"] },
        intent: { type: "string", enum: ["日常自用", "节日送礼"] },
      },
      required: ["channel", "intent"],
    },
    async execute({ channel, intent }, { signal }) {
      return campaign(signal, "?" + new URLSearchParams({ channel, intent }));
    },
  });
}
