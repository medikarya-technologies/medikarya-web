// The training area (/training): which cases exist, who may open them, how a nursing case is built from its MBBS
// case, and how it is marked. The blocks on real cases run wherever data/cases holds them (it is not in git).

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";

import { ASSESS_SETS, NURSING_CASES, assessRoleOf, isTrainingCaseId, playedAsNurse, trackOf, trainingCase } from "../catalog";
import { decideTrainingStart } from "../limits";
import { buildReport, readReportToken, reportToken } from "../report";
import { asTrainingCase, nursingOverlayFor } from "../overlays";
import { handoverPercent, nursingTotal, scopeIssues, type NursingRubric } from "../../scoring/nursing";
import { parseHandoverVerdicts } from "../../../engine/evaluation/handoverJudge";
import { playView } from "../../cases/views";
import type { ClinicalEvent } from "../../simulation/encounter-events";
import type { SimulationCaseConfig } from "../../simulation/case-schema";
import { EncounterEngine } from "../../simulation/encounter-engine";
import { upgradeLegacyCase } from "../../simulation/legacy-adapter";
import { checkLivePlan, compileLivePlan, isLivePlanCase, measuredOnArrival, scoreBedside, withLivePlan, type LivePlan } from "../../simulation/live-plan";

const MIN = 60;
const DIR = path.join(process.cwd(), "data", "cases");
const has = (id: string) => fs.existsSync(path.join(DIR, `${id}.json`));
const raw = (id: string) => JSON.parse(fs.readFileSync(path.join(DIR, `${id}.json`), "utf8"));

describe("training catalog", () => {
    it("gives every case its own id, never an MBBS one", () => {
        const all = [...NURSING_CASES, ...ASSESS_SETS.nurse.cases, ...ASSESS_SETS.doctor.cases];
        assert.equal(new Set(all.map((c) => c.id)).size, all.length);
        for (const c of all) {
            assert.notEqual(c.id, c.baseId);
            assert.ok(isTrainingCaseId(c.id));
            assert.equal(trainingCase(c.id), c);
        }
        assert.equal(isTrainingCaseId(NURSING_CASES[0].baseId), false);
    });

    it("knows each case's track and role", () => {
        assert.equal(trackOf("nursing-bleeding-after-birth"), "nursing");
        assert.equal(trackOf(ASSESS_SETS.nurse.cases[0].id), "assess");
        assert.equal(trackOf("61-year-old-man-with-severe-chest-pain-and-sweating"), null);
        assert.equal(playedAsNurse(ASSESS_SETS.nurse.cases[0].id), true);
        assert.equal(playedAsNurse(ASSESS_SETS.doctor.cases[0].id), false);
        assert.equal(assessRoleOf(ASSESS_SETS.doctor.cases[1].id), "doctor");
    });

    it("has a nursing overlay for every case played as a nurse, and none for the doctor's assessment", () => {
        for (const c of [...NURSING_CASES, ...ASSESS_SETS.nurse.cases]) assert.ok(nursingOverlayFor(c.id), c.id);
        for (const c of ASSESS_SETS.doctor.cases) assert.equal(nursingOverlayFor(c.id), undefined);
    });
});

describe("decideTrainingStart", () => {
    const fresh = { nursingToday: 0, openedToday: false, finishedBefore: false };
    it("opens nursing practice up to the daily cap, and a case already opened today after it", () => {
        assert.equal(decideTrainingStart("nursing-fit-at-36-weeks", fresh).ok, true);
        assert.equal(decideTrainingStart("nursing-fit-at-36-weeks", { ...fresh, nursingToday: 3 }).ok, false);
        assert.equal(decideTrainingStart("nursing-fit-at-36-weeks", { ...fresh, nursingToday: 3, openedToday: true }).ok, true);
        // practice can be repeated: a finished attempt does not lock it
        assert.equal(decideTrainingStart("nursing-fit-at-36-weeks", { ...fresh, finishedBefore: true }).ok, true);
    });
    it("takes each assessment case once, whatever the nursing count", () => {
        const id = ASSESS_SETS.nurse.cases[0].id;
        assert.equal(decideTrainingStart(id, { ...fresh, nursingToday: 9 }).ok, true);
        assert.equal(decideTrainingStart(id, { ...fresh, finishedBefore: true }).ok, false);
    });
    it("refuses an id that is not a training case", () => {
        assert.equal(decideTrainingStart("acute-anterior-stemi", fresh).ok, false);
    });
});

describe("nursing marks", () => {
    const rubric: NursingRubric = {
        doctorCalledBy: ["call_for_help"],
        scopes: { call_for_help: "own", uterine_massage: "own", tranexamic_acid_1g: "order", misoprostol_800mcg: "order" },
        handover: [],
    };
    const given = (action: string, minute: number): ClinicalEvent => ({ type: "INTERVENTION_GIVEN", timestamp: minute * MIN, action, consequence: "" });

    it("flags an ordered treatment given before the doctor was called, or with nobody called", () => {
        const label = (id: string) => id;
        assert.deepEqual(scopeIssues([given("uterine_massage", 1), given("call_for_help", 2), given("tranexamic_acid_1g", 4)], rubric, label), []);
        const early = scopeIssues([given("tranexamic_acid_1g", 1), given("call_for_help", 2)], rubric, label);
        assert.deepEqual(early.map((i) => [i.id, i.at_minutes, i.doctor_called_at]), [["tranexamic_acid_1g", 1, 2]]);
        const never = scopeIssues([given("misoprostol_800mcg", 3)], rubric, label);
        assert.equal(never[0].doctor_called_at, null);
        // only the first dose decides; a repeat after the call does not make the first one right
        assert.equal(scopeIssues([given("tranexamic_acid_1g", 1), given("call_for_help", 2), given("tranexamic_acid_1g", 5)], rubric, label).length, 1);
        // a dose the bedside refused (no IV line) never reached her: not held against the nurse
        const refused: ClinicalEvent = { ...given("tranexamic_acid_1g", 1), consequence: "Not given: Cannot administer IV tranexamic acid without IV access." } as ClinicalEvent;
        assert.deepEqual(scopeIssues([refused, given("call_for_help", 2)], rubric, label), []);
    });

    it("blends bedside and handover equally, with a capped penalty for each step outside the role", () => {
        assert.equal(nursingTotal(100, 100, 0), 100);
        assert.equal(nursingTotal(80, 60, 0), 70);
        assert.equal(nursingTotal(80, 60, 1), 60);
        assert.equal(nursingTotal(80, 60, 5), 50);
        assert.equal(nursingTotal(10, 0, 3), 0);
    });

    it("counts the handover points met", () => {
        const points = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
        assert.equal(handoverPercent(points, { a: true, b: true, c: false, d: true }), 75);
        assert.equal(handoverPercent([], {}), 100);
    });

    it("reads the examiner's verdicts only when every point has one", () => {
        const points = [{ id: "a", lookingFor: "" }, { id: "b", lookingFor: "" }];
        assert.deepEqual(parseHandoverVerdicts(points, '{"verdicts":{"a":true,"b":false}}'), { a: true, b: false });
        assert.equal(parseHandoverVerdicts(points, '{"verdicts":{"a":true}}'), null);
        assert.equal(parseHandoverVerdicts(points, "not json"), null);
    });
});

for (const c of NURSING_CASES) {
    describe(`nursing case ${c.id}`, { skip: !has(c.baseId) && "its MBBS case is not on this machine" }, () => {
        const overlay = nursingOverlayFor(c.id)!;

        it("names only treatments the MBBS plan has, and the calls that tell the doctor", () => {
            const ids = new Set((raw(c.baseId).live_plan.treatments as Array<{ id: string }>).map((t) => t.id));
            for (const id of Object.keys(overlay.treatments)) assert.ok(ids.has(id), `${id} is not in the plan`);
            for (const id of overlay.doctorCalledBy) assert.equal(overlay.treatments[id]?.scope, "own", id);
        });

        it("still passes the live-plan check and runs live, with its text within the tray's limits", () => {
            const changed: Record<string, any> = { ...asTrainingCase(raw(c.baseId), c), id: c.baseId };
            const base = upgradeLegacyCase(changed) as unknown as SimulationCaseConfig;
            const check = checkLivePlan(changed.live_plan, measuredOnArrival(base), (base as any).patient?.age);
            assert.deepEqual(check.errors, []);
            const live = withLivePlan(base, false) as unknown as Record<string, any>;
            assert.ok(isLivePlanCase(live as unknown as SimulationCaseConfig));
            assert.equal(live.track, "nursing");
            assert.ok(live.training_rubric && live.objective);
            for (const t of changed.live_plan.treatments) {
                assert.ok(t.label.length <= 80, `${t.id} label`);
                assert.ok(!t.detail || t.detail.length <= 140, `${t.id} detail`);
            }
        });

        it("keeps the marking out of the play view", () => {
            const view = playView(asTrainingCase(raw(c.baseId), c));
            assert.equal(view.training_rubric, undefined);
            assert.equal(view.training_debrief, undefined);
            assert.equal(view.track, "nursing");
        });
    });
}

describe("nursing PPH at the bedside", { skip: !has(NURSING_CASES[0].baseId) && "the PPH case is not on this machine" }, () => {
    const t = NURSING_CASES[0];
    const changed: Record<string, any> = { ...asTrainingCase(raw(t.baseId), t), id: t.baseId };
    const plan = changed.live_plan as LivePlan;
    const rubric = changed.training_rubric as NursingRubric;

    function play(steps: Array<[string, number]>) {
        const c = compileLivePlan(upgradeLegacyCase(changed) as unknown as SimulationCaseConfig, plan);
        const engine = new EncounterEngine(c);
        for (const [a, m] of steps) engine.giveIntervention(a, m * MIN);
        engine.advanceTo((plan.time_limit_minutes - 1) * MIN);
        return { bedside: scoreBedside(c, plan, engine.events), issues: scopeIssues(engine.events, rubric, (id) => id) };
    }

    it("scores a nurse who acts, calls, and gives tranexamic acid once ordered at 100 with nothing outside the role", () => {
        const { bedside, issues } = play([
            ["call_for_help", 1],
            ["uterine_massage", 1],
            ["iv_access", 2],
            ["rapid_crystalloid_bolus", 3],
            ["oxytocin_infusion", 3],
            ["tranexamic_acid_1g", 6],
        ]);
        assert.equal(bedside.score, 100);
        assert.ok(bedside.outcome.stabilised);
        assert.deepEqual(issues, []);
    });

    it("marks the call for help as essential for a nurse, and tranexamic acid before the call as outside the role", () => {
        const { bedside, issues } = play([
            ["uterine_massage", 1],
            ["iv_access", 2],
            ["rapid_crystalloid_bolus", 3],
            ["oxytocin_infusion", 3],
            ["tranexamic_acid_1g", 4],
        ]);
        assert.equal(bedside.items.find((i) => i.id === "call_for_help")?.status, "missed");
        assert.deepEqual(issues.map((i) => i.id), ["tranexamic_acid_1g"]);
    });
});

describe("skills report", () => {
    const secret = "test-secret";
    it("signs the account and role, and refuses a link that was changed", () => {
        const token = reportToken("user_abc", "nurse", secret);
        assert.deepEqual(readReportToken(token, secret), { userId: "user_abc", role: "nurse" });
        assert.equal(readReportToken(token, "other-secret"), null);
        const [payload, sig] = token.split(".");
        const forged = Buffer.from("doctor:user_abc").toString("base64url");
        assert.equal(readReportToken(`${forged}.${sig}`, secret), null);
        assert.equal(readReportToken(`${payload}.x${sig.slice(1)}`, secret), null);
        assert.equal(readReportToken(undefined, secret), null);
    });

    it("uses the first finished attempt per case, and gives an overall only when all are done", () => {
        const [a, b] = ASSESS_SETS.nurse.cases;
        const attempt = (caseId: string, score: number | null, at: string, provisional = false) => ({
            caseId,
            score,
            provisional,
            completedAt: at,
            feedback: { nursing: { bedside: { score: 90, items: [{ label: "Call", status: "late" }], outcome: { stabilised: true } }, handover: { percent: 50, points: [{ met: false }, { met: true }] }, scope: [] } },
        });
        const half = buildReport("nurse", [attempt(a.id, 70, "2026-12-04T10:00:00Z")]);
        assert.equal(half.complete, false);
        assert.equal(half.overall, null);
        const full = buildReport("nurse", [
            attempt(a.id, null, "2026-12-04T09:00:00Z", true),
            attempt(a.id, 70, "2026-12-04T10:00:00Z"),
            attempt(a.id, 95, "2026-12-04T11:00:00Z"),
            attempt(b.id, 80, "2026-12-04T12:00:00Z"),
        ]);
        assert.equal(full.cases[0].score, 70);
        assert.equal(full.overall, 75);
        assert.deepEqual(full.cases[0].notes, ["Late: Call", "Handover left out 1 of 2 points"]);
    });
});
