"use client";
import { useEffect, useState } from "react";
import { comb } from "@/lib/comb.fixture";
import { Button } from "@/components/ui/button";
import {
  readBrief,
  intents,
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
      <h1>Choose your campaign.</h1>
      <aside>
        Mock trend · {trend.trendHook}
        <br />
        {trend.publicSource} · {trend.capturedDate} · {trend.confidenceLevel}{" "}
        confidence
      </aside>
      <div>
        Fixed demo product · {comb.productStory} · ¥{comb.price}
        <p className="text-sm">Drafts stay in this tab.</p>
      </div>
      <label>
        Marketing focus
        <select
          name="intent"
          value={brief.intent ?? intents[0]}
          onChange={(e) =>
            setBrief({ ...brief, intent: e.target.value as Brief["intent"] })
          }
        >
          {intents.map((intent) => (
            <option key={intent}>{intent}</option>
          ))}
        </select>
      </label>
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
