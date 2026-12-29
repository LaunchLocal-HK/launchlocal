import assert from "node:assert/strict";
import test from "node:test";
import { comb, combTrends } from "../src/lib/comb.fixture.ts";
import { mockCampaign } from "../src/lib/mock-campaign.ts";
import { buildReport, formatRatio } from "../src/features/tracking/report.ts";

function sample(channel = "XHS") {
  const draft = mockCampaign(comb, combTrends, "demo-comb", channel, crypto.randomUUID());
  const results = draft.variants.map((v) => v.tracking);
  return { draft, payload: { mock: true, status: "done", results } };
}

test("matches by version within each channel and run, even in reverse order", () => {
  const codes = new Set();
  for (const channel of ["XHS", "DOUYIN", "KUAISHOU", "XHS"]) {
    const { draft, payload } = sample(channel);
    payload.results.reverse();
    const { rows } = buildReport(draft, payload);
    assert.deepEqual(rows.map((r) => [r.version, r.codeAttributedSales, r.ratio]), [
      ["A", 3, 0.25],
      ["B", 4, 0.25],
    ]);
    for (const r of rows) {
      assert.equal(r.assets.promoCode, draft.campaignId + "-" + r.version);
      codes.add(r.assets.promoCode);
    }
  }
  assert.equal(codes.size, 8);
});

test("distinguishes zero, missing measurements and undefined ratios", () => {
  const { draft, payload } = sample();
  const [a, b] = payload.results;
  a.qualifiedEnquiries = 0;
  b.codeAttributedSales = 0;
  b.estimatedROI = 0;
  const { rows } = buildReport(draft, payload);
  assert.deepEqual(rows.map((r) => formatRatio(r.ratio)), ["—", "0%"]);
  assert.deepEqual(rows.map((r) => formatRatio(r.estimatedROI)), ["—", "0%"]);
  assert.equal(formatRatio(0.2), "20%");
  assert.equal(formatRatio(-0.125), "-12.5%");
});

test("rejects incomplete, mixed or malformed tracking data", () => {
  const { draft, payload } = sample();
  const [a, b] = payload.results;
  for (const patch of [
    { campaignId: sample().draft.campaignId }, { channel: "DOUYIN" },
    { market: "TW" }, { version: "B" }, { qualifiedEnquiries: -1 },
    { codeAttributedSales: 1.5 }, { estimatedROI: "0.2" },
    { nativeNaturalnessScore: NaN }, { prepTimeMinutes: -1 }, { lastUpdated: "" },
  ]) {
    assert.throws(() => buildReport(draft, { ...payload, results: [{ ...a, ...patch }, b] }));
  }
  for (const patch of [{ mock: false }, { status: "failed" }, { results: [a] }]) {
    assert.throws(() => buildReport(draft, { ...payload, ...patch }));
  }
});

test("rejects swapped attribution assets and QR payloads", () => {
  const { draft, payload } = sample();
  const [a, b] = draft.variants.map((v) => v.output.trackingAssets);
  for (const key of Object.keys(a)) {
    const copy = structuredClone(draft);
    copy.variants[0].output.trackingAssets[key] = b[key];
    assert.throws(() => buildReport(copy, payload));
  }
});
