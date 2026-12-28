"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { readBrief } from "@/features/campaign/brief";

type Draft = { caption: string; audience: string };

export default function Review() {
  const [draft, setDraft] = useState<Draft | null>();
  const [copyStatus, setCopyStatus] = useState("");

  useEffect(() => {
    const brief = readBrief();
    const caption = brief && sessionStorage.getItem("caption");
    setDraft(
      brief && caption?.trim()
        ? { caption, audience: brief.targetMarket === "TW" ? "Taiwan" : "RedNote" }
        : null,
    );
  }, []);

  if (draft === undefined) return <div role="status">Loading your draft…</div>;
  if (!draft) {
    return (
      <>
        <h1>No saved draft.</h1>
        <a className="mt-6 block underline" href="/create">Create a caption</a>
      </>
    );
  }

  async function copyCaption(caption: string) {
    try {
      await navigator.clipboard.writeText(caption);
      setCopyStatus("Caption copied.");
    } catch {
      setCopyStatus("Select the caption above and copy it manually.");
    }
  }

  return (
    <div className="max-w-xl">
      <h1>Review your draft.</h1>
      <section className="mt-8 rounded-xl border border-primary/20 bg-white p-5">
        <h2 className="text-sm font-semibold">Sample caption · {draft.audience}</h2>
        <p className="break-words text-lg" lang={draft.audience === "Taiwan" ? "zh-Hant" : "zh-Hans"}>
          {draft.caption}
        </p>
        <Button variant="outline" onClick={() => copyCaption(draft.caption)}>
          Copy caption
        </Button>
        <div role="status" className="mt-2 text-sm">{copyStatus}</div>
      </section>
      <p>Approval opens fixed Taiwan sample results for both audiences. Nothing will be published.</p>
      <div className="flex flex-wrap items-center gap-5">
        <Button asChild className="h-auto whitespace-normal text-center">
          <a href="/dashboard">Approve demo · View sample results</a>
        </Button>
        <a className="underline" href="/create">Edit brief</a>
        <a
          className="underline"
          href="/create"
          onClick={() => {
            sessionStorage.removeItem("brief");
            sessionStorage.removeItem("caption");
          }}
        >
          Start again
        </a>
      </div>
    </div>
  );
}
