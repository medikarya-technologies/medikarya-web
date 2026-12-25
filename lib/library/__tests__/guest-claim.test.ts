import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { CLAIM_AFTER_MS, CLAIM_BEFORE_MS, GUEST_ID, claimable, guestOwner } from "../guest-claim";

import { practiceStreak } from "../milestones";

describe("claimable", () => {
  const created = new Date("2026-11-11T10:00:00Z");
  const at = (ms: number) => new Date(created.getTime() + ms).toISOString();

  it("takes the free case played just before signing up", () => {
    assert.equal(claimable(at(-5 * 60 * 1000), created), true);
    assert.equal(claimable(at(-CLAIM_BEFORE_MS), created), true);
  });

  it("allows a little clock skew after the account was made", () => {
    assert.equal(claimable(at(CLAIM_AFTER_MS), created), true);
  });

  it("leaves plays from long before, or from someone else later on a shared computer", () => {
    assert.equal(claimable(at(-CLAIM_BEFORE_MS - 1), created), false);
    assert.equal(claimable(at(CLAIM_AFTER_MS + 1), created), false);
    assert.equal(claimable(at(7 * 24 * 60 * 60 * 1000), created), false);
  });

  it("refuses dates it cannot read", () => {
    assert.equal(claimable("not a date", created), false);
    assert.equal(claimable(at(0), Number.NaN), false);
  });
});

describe("guest ids", () => {
  it("files a guest's plays the way the admin pages read them", () => {
    assert.equal(guestOwner("abc"), "guest:abc");
  });

  it("accepts only a UUID, so nothing else can be passed off as a guest", () => {
    assert.equal(GUEST_ID.test(crypto.randomUUID()), true);
    assert.equal(GUEST_ID.test("advisor:123"), false);
    assert.equal(GUEST_ID.test("user_2abc"), false);
  });
});

describe("claimed guest activity", () => {
  const plays = ["2026-12-19T18:28Z", "2026-12-19T18:29Z", "2026-12-19T18:30Z"]
    .map(created_at => ({ created_at }));

  it("uses original play dates even when the account is created later", () => {
    const streak = practiceStreak(plays, "2026-12-21");
    assert.equal(streak.current, 2);
    assert.equal(streak.lastDay, "2026-12-20");
  });

  it("expires after a missed Indian day and keeps the best run", () => {
    const streak = practiceStreak(plays, "2026-12-22");
    assert.equal(streak.current, 0);
    assert.equal(streak.best, 2);
  });

  it("starts again on return without losing the earlier best", () => {
    const streak = practiceStreak([...plays, { created_at: "2026-12-23T10:00Z" }], "2026-12-23");
    assert.equal(streak.current, 1);
    assert.equal(streak.best, 2);
  });
});
