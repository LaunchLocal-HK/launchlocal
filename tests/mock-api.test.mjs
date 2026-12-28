import assert from "node:assert/strict";
import test from "node:test";
import { comb } from "../src/lib/comb.fixture.ts";

// Start Next.js and set MOCK_TEST_URL to its local origin for integration tests.
const origin = process.env.MOCK_TEST_URL;
test("mock generation and tracking", { skip: !origin }, async () => {
  const create = (body) =>
    fetch(new URL("/api/campaign", origin), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  const track = (id) =>
    fetch(
      new URL("/api/tracking?campaignId=" + encodeURIComponent(id), origin),
    );
  const input = {
    productStory: comb.productStory,
    targetMarket: "CN_MAINLAND",
    channel: "XHS",
    trendBriefId: "demo-comb",
  };
  for (const invalid of [
    null,
    { productStory: "手工皮包" },
    { intent: "手工皮包" },
    { productStory: " " },
    { productStory: "a".repeat(301) },
    { targetMarket: "TW" },
    { channel: "bad" },
    { trendBriefId: "unknown" },
  ]) {
    assert.equal(
      (await create(invalid === null ? null : { ...input, ...invalid })).status,
      400,
    );
  }
  assert.equal((await track("unknown")).status, 400);
  const gift = await (await create({
    ...input, intent: "节日送礼", price: 1, productFacts: ["皮革"],
  })).json();
  assert.equal(gift.input.price, comb.price);
  assert.deepEqual(gift.input.productFacts, comb.productFacts);
  for (const v of gift.variants) assert.match(v.output.caption, /节日送礼/);
  const ids = new Set();
  for (const channel of ["XHS", "XHS", "DOUYIN", "KUAISHOU"]) {
    const draft = await (await create({ ...input, channel })).json();
    assert.equal(draft.status, "needs_approval");
    assert.equal(draft.mock, true);
    ids.add(draft.campaignId);
    const { results } = await (await track(draft.campaignId)).json();
    assert.deepEqual(
      results.map((r) => r.version),
      ["A", "B"],
    );
    for (const [i, row] of results.entries()) {
      assert.equal(row.channel, channel);
      assert.equal(row.market, input.targetMarket);
      assert.equal(row.campaignId, draft.campaignId);
      const v = draft.variants[i];
      assert.equal(row.version, v.version);
      assert.match(v.output.caption, /日常自用/);
      assert.ok(v.output.caption.includes(input.productStory));
      assert.equal(
        v.output.trackingAssets.promoCode,
        draft.campaignId + "-" + v.version,
      );
    }
  }
  assert.equal(ids.size, 4);
});
