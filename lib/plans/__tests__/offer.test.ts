import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { FIRST_PLAN_OFFER, offerOpen } from "../offer";

describe("first-plan offer", () => {
    it("is open through the whole of its last day in India and closed after it", () => {
        const last = FIRST_PLAN_OFFER.endsAt.slice(0, 10);
        assert.equal(offerOpen(new Date(`${last}T23:59:00+05:30`)), true);
        assert.equal(offerOpen(new Date(`${last}T00:01:00+05:30`)), true);
        assert.equal(offerOpen(new Date(Date.parse(FIRST_PLAN_OFFER.endsAt) + 60_000)), false);
    });
});
