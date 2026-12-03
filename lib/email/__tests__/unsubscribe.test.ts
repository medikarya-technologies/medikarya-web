import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { isValidUnsubscribe, unsubscribeToken } from "../unsubscribe";

const SECRET = "test-secret";

describe("weekly email unsubscribe links", () => {
  it("accepts the link made for that account", () => {
    const t = unsubscribeToken("user_abc", SECRET);
    assert.equal(t.length, 24);
    assert.equal(isValidUnsubscribe("user_abc", t, SECRET), true);
  });

  it("refuses another account's id, a changed token, a different key, or missing parts", () => {
    const t = unsubscribeToken("user_abc", SECRET);
    assert.equal(isValidUnsubscribe("user_xyz", t, SECRET), false);
    assert.equal(isValidUnsubscribe("user_abc", t.slice(0, -1) + (t.endsWith("A") ? "B" : "A"), SECRET), false);
    assert.equal(isValidUnsubscribe("user_abc", t, "other-secret"), false);
    assert.equal(isValidUnsubscribe("user_abc", undefined, SECRET), false);
    assert.equal(isValidUnsubscribe(undefined, t, SECRET), false);
    assert.equal(isValidUnsubscribe("user_abc", t, undefined), false);
  });

  it("only signs real account ids", () => {
    const t = unsubscribeToken("guest:123", SECRET);
    assert.equal(isValidUnsubscribe("guest:123", t, SECRET), false);
  });

  // The sending script (marketing/outreach/weekly-case.mjs) computes the same value without this module.
  it("matches a fixed value, so the script and the site cannot drift apart unnoticed", () => {
    assert.equal(unsubscribeToken("user_abc", SECRET), "wV5Rm_Bc_8UvqXGNBslnahrL");
  });
});
