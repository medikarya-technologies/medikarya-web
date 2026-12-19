import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { dateFrom, formatDateIST, formatDateTimeIST, formatTimeIST, indiaDay, indiaHour } from "../date-time";

describe("Indian calendar and clock", () => {
  it("displays an old UTC record at its actual Indian time, with an explicit zone", () => {
    const value = "2026-12-19T11:56:22+00:00";
    assert.equal(formatDateIST(value), "19 Dec 2026");
    assert.match(formatTimeIST(value), /05:26.*pm.*IST/i);
    assert.match(formatDateTimeIST(value), /19 Dec 2026.*05:26.*pm.*IST/i);
    assert.equal(indiaHour(value), 17);
  });

  it("rolls the day, month and year at Indian midnight", () => {
    assert.equal(indiaDay("2026-12-31T18:29:59.999Z"), "2026-12-31");
    assert.equal(indiaDay("2026-12-31T18:30:00Z"), "2027-01-01");
    assert.equal(formatDateIST("2026-12-31T20:00:00Z"), "1 Jan 2027");
    assert.equal(indiaHour("2026-12-31T20:00:00Z"), 1);
  });

  it("does not shift dates entered without a clock, or double-shift an IST timestamp", () => {
    assert.equal(indiaDay("2026-12-19"), "2026-12-19");
    assert.equal(formatDateIST("2026-12-19"), "19 Dec 2026");
    assert.equal(formatDateTimeIST("2026-12-19T17:26:22+05:30"), formatDateTimeIST("2026-12-19T11:56:22Z"));
  });

  it("reads legacy timestamps without an offset as UTC, not as the viewer's clock", () => {
    assert.equal(dateFrom("2026-12-19 11:56:22").toISOString(), "2026-12-19T11:56:22.000Z");
    assert.equal(formatDateTimeIST("2026-12-19T11:56:22"), formatDateTimeIST("2026-12-19T11:56:22Z"));
  });

  it("handles missing or malformed dates without crashing a page", () => {
    for (const value of [null, undefined, "", "not a date", new Date(NaN)]) {
      assert.equal(formatDateIST(value), "—");
      assert.equal(formatDateTimeIST(value), "—");
      assert.equal(formatTimeIST(value), "—");
      if (value !== undefined) assert.equal(indiaDay(value), "");
    }
  });

  it("keeps a month-only label short and always uses IST even if a caller supplies another zone", () => {
    assert.equal(formatDateIST("2026-12-31T20:00:00Z", { month: "long", year: "numeric", timeZone: "UTC" }), "January 2027");
    assert.match(formatTimeIST("2026-12-31T20:00:00Z", { timeZone: "America/New_York", hour12: false }), /01:30.*am.*IST/i);
  });

  it("shows identical results on a UTC server and browsers in other timezones", () => {
    const original = process.env.TZ;
    try {
      const results = ["UTC", "America/Los_Angeles", "Asia/Kolkata", "Pacific/Auckland"].map((zone) => {
        process.env.TZ = zone;
        return [formatDateTimeIST("2026-12-31T20:00:00Z"), formatDateIST("2026-12-19"), indiaDay("2026-12-31T20:00:00")];
      });
      for (const result of results) assert.deepEqual(result, results[0]);
    } finally {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    }
  });
});
