import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { batchHighlights, buildBatchReport, firstAttempts, lostMostLine, type ReportRow } from "../batch-report";

const at = (day: number, hour = 10) => new Date(Date.UTC(2026, 11, day, hour)).toISOString();
const row = (user: string, caseId: string, day: number, score: number, over: Partial<ReportRow> = {}): ReportRow => ({
    user_id: user,
    case_id: caseId,
    created_at: at(day),
    score,
    historyScore: 20,
    testingScore: 10,
    reasoningScore: 24,
    diagnosisScore: 15,
    managementScore: 5,
    missedRedFlags: [],
    ...over,
});
const titles = new Map([
    ["stemi", "Chest pain in a 55-year-old man"],
    ["dengue", "Fever with low platelets"],
]);

describe("batch report: which attempt counts", () => {
    it("keeps each student's first finished attempt at each case, even if a retry scored higher", () => {
        const rows = [row("a", "stemi", 3, 90), row("a", "stemi", 2, 40), row("b", "stemi", 2, 70), row("a", "dengue", 4, 60)];
        const kept = firstAttempts(rows).map((r) => `${r.user_id}:${r.case_id}:${r.score}`);
        assert.deepEqual(kept, ["a:stemi:40", "b:stemi:70", "a:dengue:60"]);
    });

    it("skips provisional and unscored attempts, so the next final attempt counts", () => {
        const rows = [row("a", "stemi", 1, 10, { provisional: true }), row("a", "stemi", 2, 80), { ...row("b", "stemi", 1, 0), score: null }];
        assert.deepEqual(
            firstAttempts(rows).map((r) => r.score),
            [80]
        );
    });
});

describe("batch report: per case", () => {
    it("gives the number of students, the average and the range of first-attempt scores", () => {
        const r = buildBatchReport([row("a", "stemi", 1, 50), row("b", "stemi", 1, 71), row("c", "stemi", 1, 90), row("a", "stemi", 2, 100)], titles);
        assert.equal(r.cases.length, 1);
        const c = r.cases[0];
        assert.equal(c.title, "Chest pain in a 55-year-old man");
        assert.equal(c.students, 3);
        assert.equal(c.average, 70);
        assert.equal(c.low, 50);
        assert.equal(c.high, 90);
    });

    it("puts the weakest part of the case first and names it in the summary line", () => {
        const r = buildBatchReport([row("a", "stemi", 1, 60, { managementScore: 0 }), row("b", "stemi", 1, 60, { managementScore: 2 })], titles);
        assert.equal(r.cases[0].skills[0].id, "management");
        assert.equal(r.cases[0].skills[0].average, 10);
        assert.match(r.cases[0].lostMost, /^Management \(10%\)/);
    });

    it("counts how many students missed each red flag, most missed first", () => {
        const r = buildBatchReport(
            [
                row("a", "stemi", 1, 60, { missedRedFlags: ["ecg_within_10_min", "aspirin"] }),
                row("b", "stemi", 1, 60, { missedRedFlags: ["ecg_within_10_min"] }),
                row("c", "stemi", 1, 60, { missedRedFlags: [] }),
            ],
            titles
        );
        const missed = r.cases[0].missed.map((g) => [g.label, g.count]);
        assert.deepEqual(missed, [
            ["ECG within 10 min", 2],
            ["Aspirin", 1],
        ]);
        assert.match(r.cases[0].lostMost, /missed most: ecg within 10 min/);
    });

    it("orders cases by how many students played them, then the weaker average first", () => {
        const r = buildBatchReport([row("a", "stemi", 1, 80), row("a", "dengue", 1, 40), row("b", "dengue", 1, 60), row("c", "other", 1, 30)], titles);
        assert.deepEqual(
            r.cases.map((c) => c.caseId),
            ["dengue", "other", "stemi"]
        );
        assert.equal(r.cases[1].title, "A case no longer in the library");
    });
});

describe("batch report: whole batch", () => {
    it("counts students and counted attempts, and pools the parts across cases", () => {
        const r = buildBatchReport([row("a", "stemi", 1, 80), row("a", "stemi", 2, 90), row("b", "dengue", 1, 40, { historyScore: 5 })], titles);
        assert.equal(r.students, 2);
        assert.equal(r.attempts, 2);
        const history = r.skills.find((s) => s.id === "history");
        assert.equal(history?.average, 50); // (80% + 20%) / 2
    });

    it("is empty, not broken, when nobody has played", () => {
        const r = buildBatchReport([], titles);
        assert.deepEqual(r, { students: 0, attempts: 0, cases: [], skills: [], missed: [] });
    });

    it("says so when an attempt recorded no detail", () => {
        assert.equal(lostMostLine([], []), "Not enough detail recorded");
    });
});

describe("batch report: what stands out", () => {
    it("weights the average by students and names the hardest case and weakest part", () => {
        const r = buildBatchReport([row("a", "stemi", 1, 80), row("b", "stemi", 1, 60), row("a", "dengue", 2, 40, { historyScore: 5 })], titles);
        const h = batchHighlights(r);
        assert.equal(h?.average, 60); // (80 + 60 + 40) / 3
        assert.equal(h?.hardest?.caseId, "dengue");
        assert.equal(h?.weakest?.id, r.skills[0].id);
    });

    it("has no hardest case with only one case, and nothing at all before anyone plays", () => {
        assert.equal(batchHighlights(buildBatchReport([row("a", "stemi", 1, 80)], titles))?.hardest, null);
        assert.equal(batchHighlights(buildBatchReport([], titles)), null);
    });
});
