"use client";
import { useEffect, useState } from "react";
import { readDraft } from "@/features/campaign/draft";
import { buildReport, type Report } from "@/features/tracking/report";
import { Results } from "@/features/tracking/results";

export default function Dashboard() {
  const [report, setReport] = useState<Report>();
  const [state, setState] = useState("loading");
  useEffect(() => {
    const draft = readDraft();
    if (!draft || sessionStorage.getItem("approval") !== draft.campaignId) {
      setState(draft ? "review" : "missing");
      return;
    }
    const controller = new AbortController();
    fetch("/api/tracking?campaignId=" + encodeURIComponent(draft.campaignId), {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const data = await response.json();
        if (!controller.signal.aborted) setReport(buildReport(draft, data));
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("failed");
      });
    return () => controller.abort();
  }, []);
  if (!report) {
    if (state === "loading") return <div role="status">Loading results…</div>;
    if (state === "failed")
      return <a href="/dashboard">Results unavailable. Try again →</a>;
    return state === "review" ? (
      <a href="/review">Review and approve your drafts first →</a>
    ) : (
      <a href="/create">Create a demo campaign first →</a>
    );
  }
  return <Results report={report} />;
}
