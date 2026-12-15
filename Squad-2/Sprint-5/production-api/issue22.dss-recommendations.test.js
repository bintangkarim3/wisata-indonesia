"use strict";
const test = require("node:test"); const assert = require("node:assert/strict");
const { buildRecommendations } = require("../../dss-payout-dashboard/lib/recommendations");
test("recommends action for pending and invalid allocations", () => {
 const r=buildRecommendations({payout:{pending_count:2,failed_count:0,review_count:0},kyc:{pending_queue_count:null},alerts:[{type:"INVALID_ALLOCATION",count:1}]});
 assert.ok(r.some(x=>x.title.includes("payout tertunda")));
 assert.ok(r.some(x=>x.title.includes("Tahan payout")));
 assert.ok(r.some(x=>x.title.includes("antrean KYC")));
});
test("does not fabricate payout recommendations when counts are zero", () => {
 const r=buildRecommendations({payout:{pending_count:0,failed_count:0,review_count:0},kyc:{pending_queue_count:0},alerts:[]});
 assert.equal(r.length,1); assert.match(r[0].title,/Tidak ada alert/);
});
