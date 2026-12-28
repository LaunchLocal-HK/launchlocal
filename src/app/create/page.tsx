"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { readBrief, type Brief } from "@/features/campaign/brief";

export default function Create() {
  const [brief, setBrief] = useState<Brief | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    setBrief(readBrief() ?? { productStory: "", targetMarket: "TW" });
  }, []);

  if (!brief) return <div role="status">Loading your brief…</div>;

  return (
    <form
      className="grid max-w-lg gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        try {
          sessionStorage.removeItem("caption");
          sessionStorage.setItem("brief", JSON.stringify(brief));
        } catch {
          setError(true);
          return;
        }
        location.assign("/running");
      }}
    >
      <h1>Tell your story.</h1>
      <label>
        Product story
        <input
          name="productStory"
          required
          maxLength={300}
          pattern=".*\S.*"
          placeholder="手工帆布袋"
          value={brief.productStory}
          onChange={(e) => setBrief({ ...brief, productStory: e.target.value })}
          aria-describedby="story-hint"
        />
      </label>
      <div id="story-hint" className="-mt-4 flex justify-between gap-3 text-sm">
        <span>Use sample details only. Drafts stay in this tab.</span>
        <span className="shrink-0">{brief.productStory.length} / 300</span>
      </div>
      <label>
        Audience
        <select
          name="targetMarket"
          value={brief.targetMarket}
          onChange={(e) =>
            setBrief({ ...brief, targetMarket: e.target.value === "XHS" ? "XHS" : "TW" })
          }
        >
          <option value="TW">Taiwan</option>
          <option value="XHS">RedNote</option>
        </select>
      </label>
      {error && <div role="alert">Allow site storage to save your brief and try again.</div>}
      <Button>Generate sample caption</Button>
    </form>
  );
}
