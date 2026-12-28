import assert from "node:assert/strict";
import test from "node:test";
import { comb, combTrends } from "../src/lib/comb.fixture.ts";
import {
  mockCampaign,
  mockFailure,
  mockRun,
} from "../src/lib/mock-campaign.ts";

test("each channel gets two versions of one mainland activity and distinct attribution", () => {
  const assets = new Set();
  const captions = new Set();
  for (const channel of ["XHS", "DOUYIN", "KUAISHOU"]) {
    const campaign = mockCampaign(comb, combTrends, "demo-comb", channel);
    const { campaignId, input, variants } = campaign;
    assert.equal(campaign.mock, true);
    assert.equal(input.channel, channel);
    assert.equal(input.targetMarket, "CN_MAINLAND");
    assert.deepEqual(
      variants.map((v) => v.version),
      ["A", "B"],
    );
    for (const { output, tracking, version } of variants) {
      assert.equal(tracking.version, version);
      assert.equal(tracking.campaignId, campaignId);
      assert.equal(tracking.channel, input.channel);
      assert.equal(tracking.market, input.targetMarket);
      assert.equal(tracking.estimatedROI, null);
      assert.ok(output.hook.includes(combTrends[input.trendBriefId].trendHook));
      assert.ok(output.caption.includes(input.productStory));
      assert.ok(output.dmReplyTemplates.price.includes(String(input.price)));
      assert.equal(
        output.complianceFlags[0].riskLevel,
        "high_requires_native_review",
      );
      const { uniqueUrl, qrCode, promoCode, dmKeyword } = output.trackingAssets;
      assert.equal(qrCode, uniqueUrl);
      for (const value of [uniqueUrl, promoCode, dmKeyword]) {
        assert.ok(!assets.has(value));
        assets.add(value);
      }
      captions.add(output.caption);
    }
    assert.deepEqual(JSON.parse(JSON.stringify(campaign)), campaign);
  }
  assert.equal(captions.size, 6);
});

test("another product and trend require no changes to the generator", () => {
  const bag = {
    productStory: "帆布袋",
    productFacts: ["纯棉"],
    price: 22,
    claimsToAvoid: [],
    trackingCodePrefix: "BAG",
    stock: "有货",
    shipping: "到店自取",
    authenticity: "纯棉帆布",
  };
  const trends = { bag: { ...combTrends["demo-comb"], trendHook: "通勤穿搭" } };
  const result = mockCampaign(bag, trends, "bag", "XHS");
  assert.doesNotMatch(
    JSON.stringify(result),
    /梳|贝壳|石榴花|39 元|69 元|COMB|送礼/,
  );
  assert.match(result.variants[0].output.caption, /通勤穿搭.*帆布袋.*22/);
  assert.throws(
    () => mockCampaign(bag, trends, "missing", "XHS"),
    /Unknown trend/,
  );
});

test("mock states include human approval and actionable failure", () => {
  assert.deepEqual(
    mockRun.map((step) => step.status),
    ["queued", "running", "needs_approval", "done"],
  );
  assert.equal(mockFailure.status, "failed");
  assert.match(mockFailure.recovery, /重试/);
});
