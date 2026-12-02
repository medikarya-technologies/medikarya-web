import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { PILOT_RATINGS, pilotEventKey, summarisePilot, type PilotAnswer } from "../pilot-survey";
import { cleanFeedback } from "../../events/feedback";

const answer = (over: Partial<PilotAnswer> = {}): PilotAnswer => ({
  overall: 4,
  roundOne: null,
  roundTwo: null,
  realism: null,
  recommend: null,
  studyYear: null,
  liked: "",
  improve: "",
  contactOk: false,
  createdAt: "2026-12-10T10:00:00.000Z",
  ...over,
});

describe("pilot survey", () => {
  it("keys each batch's answers apart from events and from other batches", () => {
    assert.equal(pilotEventKey("workshop: SGT 2023"), "pilot:workshop: SGT 2023");
    assert.notEqual(pilotEventKey("workshop: A"), pilotEventKey("workshop: B"));
  });

  it("asks four ratings, one per stored column, and only the first is required", () => {
    assert.deepEqual(
      PILOT_RATINGS.map((r) => r.key),
      ["overall", "roundOne", "roundTwo", "realism"]
    );
    assert.deepEqual(
      PILOT_RATINGS.map((r) => r.required),
      [true, false, false, false]
    );
    assert.equal(cleanFeedback({ roundOne: 5 }).ok, false);
    assert.equal(cleanFeedback({ overall: 5 }).ok, true);
  });

  it("averages each question over the students who answered it", () => {
    const s = summarisePilot([answer({ overall: 5, roundOne: 4 }), answer({ overall: 3 }), answer({ overall: 4, roundOne: 2 })]);
    assert.equal(s.count, 3);
    assert.equal(s.averages.overall, 4);
    assert.equal(s.averages.roundOne, 3);
    assert.equal(s.averages.realism, null);
  });

  it("gives the recommend score as promoters minus detractors", () => {
    const s = summarisePilot([answer({ recommend: 10 }), answer({ recommend: 9 }), answer({ recommend: 3 }), answer({ recommend: 8 })]);
    assert.equal(s.recommendScore, 25);
    assert.equal(s.recommendCount, 4);
    // what the report shows the college: how many gave 9 or 10, and the average out of 10
    assert.equal(s.recommendHigh, 2);
    assert.equal(s.recommendAverage, 7.5);
  });

  it("quotes students' own words newest first, skipping blanks, up to the limit", () => {
    const s = summarisePilot(
      [
        answer({ liked: "The ECG part", createdAt: "2026-12-10T10:00:00Z" }),
        answer({ liked: "  ", createdAt: "2026-12-12T10:00:00Z" }),
        answer({ liked: "Talking to the patient", improve: "Faster replies", createdAt: "2026-12-11T10:00:00Z" }),
      ],
      1
    );
    assert.deepEqual(s.liked, ["Talking to the patient"]);
    assert.deepEqual(s.improve, ["Faster replies"]);
  });

  it("counts years of study, most first", () => {
    const s = summarisePilot([answer({ studyYear: "Final year" }), answer({ studyYear: "Intern" }), answer({ studyYear: "Final year" }), answer()]);
    assert.deepEqual(s.years, [
      { year: "Final year", count: 2 },
      { year: "Intern", count: 1 },
    ]);
  });
});
