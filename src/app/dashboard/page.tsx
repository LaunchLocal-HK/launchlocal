"use client";
import { useEffect, useState } from "react";
import { readDraft } from "@/features/campaign/draft";
import type { TrackingResult } from "@/lib/contracts";

export default function Dashboard() {
  const [rows, setRows] = useState<TrackingResult[]>([]);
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
        const { results, mock } = await response.json();
        if (
          mock !== true ||
          !Array.isArray(results) ||
          results.length !== 2 ||
          !results.every(
            (r, i) =>
              r.campaignId === draft.campaignId &&
              r.version === draft.variants[i].version &&
              r.channel === draft.input.channel &&
              r.market === draft.input.targetMarket &&
              Number.isInteger(r.qualifiedEnquiries) &&
              Number.isInteger(r.codeAttributedSales),
          )
        )
          throw Error();
        setRows(results);
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("failed");
      });
    return () => controller.abort();
  }, []);
  if (!rows.length) {
    if (state === "loading") return <div role="status">Loading results…</div>;
    if (state === "failed")
      return <a href="/dashboard">Results unavailable. Try again →</a>;
    return state === "review" ? (
      <a href="/review">Review and approve your drafts first →</a>
    ) : (
      <a href="/create">Create a demo campaign first →</a>
    );
  }
  return (
    <>
      <h1>Sample results</h1>
      <p>
        Mock · {rows[0].market} · {rows[0].channel} · Nothing was published.
      </p>
      <div className="break-all text-sm">{rows[0].campaignId}</div>
      <table className="my-6 w-full text-left text-sm">
        <thead>
          <tr>
            <th>Version</th>
            <th>Enquiries</th>
            <th>Sales</th>
            <th>ROI</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr className="border-t" key={row.version}>
              <td className="py-4">{row.version}</td>
              <td>{row.qualifiedEnquiries}</td>
              <td>{row.codeAttributedSales}</td>
              <td>
                {row.estimatedROI === null ? "—" : row.estimatedROI * 100 + "%"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>— Unmeasured</p>
      <a href="/review">Back to drafts →</a>
    </>
  );
}
