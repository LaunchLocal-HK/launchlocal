"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  readBrief,
  channels,
  trend,
  initialBrief,
  type Brief,
} from "@/features/campaign/brief";

export default function Create() {
  const [brief, setBrief] = useState<Brief | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    setBrief(readBrief() ?? initialBrief);
  }, []);

  if (!brief) return <div role="status">Loading your brief…</div>;

  return (
    <form
      className="grid max-w-lg gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        try {
          sessionStorage.removeItem("campaign");
          sessionStorage.removeItem("approval");
          sessionStorage.setItem("brief", JSON.stringify(brief));
        } catch {
          setError(true);
          return;
        }
        location.assign("/running");
      }}
    >
      <h1>Tell your story.</h1>
      <aside>
        Mock trend · {trend.trendHook}
        <br />
        {trend.publicSource} · {trend.capturedDate} · {trend.confidenceLevel}{" "}
        confidence
      </aside>
      <label>
        Daily edition · Edit the sample story
        <input
          name="productStory"
          required
          maxLength={300}
          pattern=".*\S.*"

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
        Mainland China · Channel
        <select
          name="channel"
          value={brief.channel}
          onChange={(e) =>
            setBrief({ ...brief, channel: e.target.value as Brief["channel"] })
          }
        >
          {Object.entries(channels).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <div role="alert">
          Allow site storage to save your brief and try again.
        </div>
      )}
      <Button>Generate A/B drafts</Button>
    </form>
  );
}
