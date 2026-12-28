"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { readDraft } from "@/features/campaign/draft";
import { channels, trend } from "@/features/campaign/brief";
import type { Draft } from "@/features/agents/mock";

export default function Review() {
  const [draft, setDraft] = useState<Draft | null>();
  const [message, setMessage] = useState("");
  useEffect(() => {
    setDraft(readDraft());
  }, []);
  if (draft === undefined) return <div role="status">Loading your draft…</div>;
  if (!draft)
    return (
      <>
        <h1>No saved draft.</h1>
        <a href="/create">Create a campaign</a>
      </>
    );
  return (
    <div className="grid gap-6 break-words [overflow-wrap:anywhere]">
      <h1>Review your drafts.</h1>
      <div>
        Mock · Mainland China · {channels[draft.input.channel]} ·{" "}
        {trend.trendHook}
      </div>
      <aside className="rounded-xl border p-4">
        <h2 className="font-semibold">
          Manual review required · Sample risk checklist
        </h2>
        {draft.variants[0].output.complianceFlags.map((f) => (
          <div key={f.rule}>
            {f.rule} → {f.safeRewrite}
          </div>
        ))}
      </aside>
      <div className="grid gap-4 md:grid-cols-2">
        {draft.variants.map(({ version, output: o }) => (
          <section
            key={version}
            className="min-w-0 rounded-xl border bg-white p-5"
          >
            <h2 className="font-semibold">Version {version}</h2>
            <p lang="zh-Hans">{o.caption}</p>
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(o.caption);
                  setMessage("Caption copied. " + version);
                } catch {
                  setMessage("Select the caption and copy it manually.");
                }
              }}
            >
              Copy caption {version}
            </Button>
            <details className="mt-4">
              <summary>Video, community & landing page</summary>
              <p>{o.shortVideoScript}</p>
              <p>{o.communityPost}</p>
              <p>{o.landingPageCopy}</p>
            </details>
            <details className="mt-4">
              <summary>DM replies</summary>
              {(["price", "stock", "shipping", "authenticity"] as const).map(
                (k) => (
                  <p key={k}>
                    {k} · {o.dmReplyTemplates[k]}
                  </p>
                ),
              )}
            </details>
            <details className="mt-4">
              <summary>Mock tracking assets</summary>
              <p>Promo · {o.trackingAssets.promoCode}</p>
              <p>DM · {o.trackingAssets.dmKeyword}</p>
              <p>URL / QR payload · {o.trackingAssets.uniqueUrl}</p>
            </details>
          </section>
        ))}
      </div>
      <div role="status">{message}</div>
      <div>
        Approve both samples for simulated results only. Nothing will be
        published.
      </div>
      <div className="flex flex-wrap gap-5 items-center">
        <Button
          onClick={() => {
            try {
              sessionStorage.setItem("approval", draft.campaignId);
              location.assign("/dashboard");
            } catch {
              setMessage("Allow site storage and try again.");
            }
          }}
        >
          Approve demo · View results
        </Button>
        <a href="/create" className="underline">
          Edit brief
        </a>
        <a
          href="/create"
          className="underline"
          onClick={() => {
            for (const key of ["brief", "campaign", "approval"])
              sessionStorage.removeItem(key);
          }}
        >
          Start again
        </a>
      </div>
    </div>
  );
}
