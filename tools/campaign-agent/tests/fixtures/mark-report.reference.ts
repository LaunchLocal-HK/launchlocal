// Reference snapshot of PR #10 report.ts at commit 90dbf2a.
// https://github.com/LaunchLocal-HK/launchlocal/blob/90dbf2a/src/features/tracking/report.ts
// Kept solely for compatibility tests; not imported by production code.
import type { Draft } from "@/features/agents/mock";
import type { TrackingResult } from "@/lib/contracts";

const percent = new Intl.NumberFormat("en", {
  style: "percent",
  maximumFractionDigits: 2,
});

export function formatRatio(value: number | null) {
  return value === null ? "—" : percent.format(value);
}

function count(value: number) {
  return Number.isSafeInteger(value) && value >= 0;
}

// Only bind results to the approved demo assets. Response order is irrelevant.
export function buildReport(draft: Draft, payload: unknown) {
  const data = payload as { mock?: boolean; status?: string; results?: TrackingResult[] };
  const results = data?.results;
  if (
    data?.mock !== true ||
    data.status !== "done" ||
    !Array.isArray(results) ||
    results.length !== 2
  ) throw Error("Expected two completed demo results");

  const rows = draft.variants.map(({ version, output }) => {
    const row = results.find((r) => r?.version === version);
    const assets = output.trackingAssets;
    const id = draft.campaignId;
    if (
      !row ||
      row.campaignId !== id ||
      row.channel !== draft.input.channel ||
      row.market !== draft.input.targetMarket ||
      !count(row.qualifiedEnquiries) ||
      !count(row.codeAttributedSales) ||
      !Number.isFinite(row.prepTimeMinutes) || row.prepTimeMinutes < 0 ||
      (row.nativeNaturalnessScore !== null && !Number.isFinite(row.nativeNaturalnessScore)) ||
      (row.estimatedROI !== null && !Number.isFinite(row.estimatedROI)) ||
      typeof row.lastUpdated !== "string" ||
      !Number.isFinite(Date.parse(row.lastUpdated)) ||
      assets.promoCode !== `${id}-${version}` ||
      assets.dmKeyword !== `${id}-咨询${version}` ||
      assets.uniqueUrl !== `https://example.invalid/c/${encodeURIComponent(id)}/${version}` ||
      assets.qrCode !== assets.uniqueUrl
    ) throw Error("Invalid demo attribution");

    const ratio = row.qualifiedEnquiries
      ? row.codeAttributedSales / row.qualifiedEnquiries
      : null;
    return { ...row, ratio, assets, caption: output.caption };
  });

  return { rows, intent: draft.intent, input: draft.input };
}

export type Report = ReturnType<typeof buildReport>;
