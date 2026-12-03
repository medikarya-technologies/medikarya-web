import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { CARD_MAX_SHOWS, parseCardMemory, shouldShowCard, type InstallState } from "../install-card";

const android: InstallState = { installed: false, canPrompt: true, ios: false };
const iphone: InstallState = { installed: false, canPrompt: false, ios: true };
const fresh = { shows: 0, dismissed: false };

describe("install card", () => {
  it("shows on a phone that can install, the first time", () => {
    assert.equal(shouldShowCard(fresh, android, true), true);
    assert.equal(shouldShowCard(fresh, iphone, true), true);
  });

  it("never shows on a laptop, once installed, or when the browser cannot install", () => {
    assert.equal(shouldShowCard(fresh, android, false), false);
    assert.equal(shouldShowCard(fresh, { ...android, installed: true }, true), false);
    assert.equal(shouldShowCard(fresh, { installed: false, canPrompt: false, ios: false }, true), false);
  });

  it("stops after Not now, or after the last allowed showing", () => {
    assert.equal(shouldShowCard({ shows: 1, dismissed: true }, android, true), false);
    assert.equal(shouldShowCard({ shows: CARD_MAX_SHOWS - 1, dismissed: false }, android, true), true);
    assert.equal(shouldShowCard({ shows: CARD_MAX_SHOWS, dismissed: false }, android, true), false);
  });

  it("reads what the browser stored, and anything broken as a fresh start", () => {
    assert.deepEqual(parseCardMemory('{"shows":2,"dismissed":true}'), { shows: 2, dismissed: true });
    assert.deepEqual(parseCardMemory(null), fresh);
    assert.deepEqual(parseCardMemory("not json"), fresh);
    assert.deepEqual(parseCardMemory('{"shows":"lots","dismissed":"yes"}'), fresh);
    assert.deepEqual(parseCardMemory('{"shows":-4.5}'), fresh);
  });
});
