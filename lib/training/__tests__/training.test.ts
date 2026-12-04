// The training area (/training): which cases exist, who may open them, how a nursing case is built from its MBBS
// case, and how it is marked. The blocks on real cases run wherever data/cases holds them (it is not in git).

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";

import { ASSESS_SETS, NURSING_CASES, assessRoleOf, isTrainingCaseId, playedAsNurse, trackOf, trainingCase } from "../catalog";
import { decideTrainingStart } from "../limits";
import { buildReport, readReportToken, reportToken } from "../report";
import { afterRound, cleanName, cleanRegistration, freshOpens, gateRound, nextRound, restartNote, scorecardPath } from "../flow";
import { alertForNurse, asTrainingCase, nursingOverlayFor } from "../overlays";
import { batchCsv, batchResultsToken, batchRow, batchState, batchSummary, checkBatchRequest, csvCell, endOfIndiaDay, indiaStamp, places, readBatchResultsToken, sortRows, type MemberIn } from "../batches";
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
            // the bedside's Call the doctor button: a treatment the plan has, that counts as telling the doctor
            assert.equal(view.nurse_call, overlay.doctorCalledBy[0]);
            assert.ok((raw(c.baseId).live_plan.treatments as Array<{ id: string }>).some((t) => t.id === view.nurse_call));
        });
    });
}

describe("bedside alerts in a nursing case", () => {
    it("drops a greeting to the doctor and keeps the rest word for word", () => {
        assert.equal(alertForNurse("Doctor, she is convulsing again! Sats {spo2}%!"), "She is convulsing again! Sats {spo2}%!");
        assert.equal(alertForNurse("Doctor! Her BP is {bp}."), "Her BP is {bp}.");
        assert.equal(alertForNurse("We need help now, doctor!"), "We need help now!");
        assert.equal(alertForNurse("Call the doctor to the bedside."), "Call the doctor to the bedside.");
        assert.equal(alertForNurse(undefined), undefined);
    });

    const raw = () => ({
        title: "x",
        live_plan: {
            treatments: [],
            stages: [{ id: "s1", at_minutes: 4, nurse_says: "Doctor, her headache is getting worse. BP {bp}." }],
            recovery: { after_minutes: 4, nurse_says: "Doctor, her BP has settled." },
        },
    });

    it("rewords the stages and the recovery for a nurse, not for the junior doctor's round", () => {
        const nurse = asTrainingCase(raw(), NURSING_CASES[1]);
        assert.equal(nurse.live_plan.stages[0].nurse_says, "Her headache is getting worse. BP {bp}.");
        assert.equal(nurse.live_plan.recovery.nurse_says, "Her BP has settled.");
        const doctor = asTrainingCase(raw(), ASSESS_SETS.doctor.cases[0]);
        assert.equal(doctor.live_plan.stages[0].nurse_says, "Doctor, her headache is getting worse. BP {bp}.");
    });
});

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

describe("assessment flow", () => {
    const [r1, r2] = ASSESS_SETS.nurse.cases;
    const none = new Set<string>();
    const first = new Set([r1.id]);

    it("plays the rounds in order and ends on the scorecard", () => {
        assert.equal(nextRound("nurse", none)?.id, r1.id);
        assert.equal(nextRound("nurse", first)?.id, r2.id);
        assert.equal(nextRound("nurse", new Set([r1.id, r2.id])), null);
        assert.deepEqual(afterRound(r1.id), { href: `/training/assess/play/${r2.id}`, label: "Go to round 2", last: false });
        assert.deepEqual(afterRound(r2.id), { href: scorecardPath("nurse"), label: "See your scorecard", last: true });
        assert.equal(afterRound("nursing-bleeding-after-birth"), null);
    });

    it("opens only the next round, and only after Begin", () => {
        assert.deepEqual(gateRound("nurse", r1.id, none, true), { ok: true });
        assert.deepEqual(gateRound("nurse", r1.id, none, false), { redirect: "/training/assess/nurse" });
        assert.deepEqual(gateRound("nurse", r2.id, none, true), { redirect: `/training/assess/play/${r1.id}` });
        assert.deepEqual(gateRound("nurse", r1.id, first, true), { redirect: `/training/assess/play/${r2.id}` });
        // a round already done before Begin existed still lets the candidate go on
        assert.deepEqual(gateRound("nurse", r2.id, first, false), { ok: true });
        assert.deepEqual(gateRound("nurse", r2.id, new Set([r1.id, r2.id]), true), { redirect: scorecardPath("nurse") });
    });

    it("counts fresh openings, not carrying on, and says when a round was started again", () => {
        const opens = freshOpens([
            { case_id: r1.id, resumed: false },
            { case_id: r1.id, resumed: true },
            { case_id: r2.id, resumed: false },
            { case_id: r2.id, resumed: false },
            { case_id: r2.id, resumed: false },
        ]);
        assert.equal(opens.get(r1.id), 1);
        assert.equal(restartNote(opens.get(r1.id)), null);
        assert.equal(restartNote(undefined), null);
        assert.match(restartNote(opens.get(r2.id)) ?? "", /^Started again 2 times/);
        assert.match(restartNote(2) ?? "", /^Started again once/);
    });

    it("tidies the name and registration number typed on the scorecard", () => {
        assert.equal(cleanName("  Priya   Sharma "), "Priya Sharma");
        assert.equal(cleanName("प्रिया शर्मा"), "प्रिया शर्मा");
        assert.equal(cleanName("A"), null);
        assert.equal(cleanName("12345"), null);
        assert.equal(cleanName("x".repeat(81)), null);
        assert.equal(cleanRegistration(""), null);
        assert.equal(cleanRegistration(undefined), null);
        assert.equal(cleanRegistration(" DL-12345/2021 "), "DL-12345/2021");
        assert.equal(cleanRegistration("<script>"), false);
    });
});

describe("hiring batches", () => {
    const secret = "test-secret";
    const ID = "3f2b8c1e-9a4d-4c2b-8e7f-1a2b3c4d5e6f";

    it("checks a new batch", () => {
        const ok = checkBatchRequest({ org: "  St  Mary's Hospital ", role: "nurse", closesOn: "2026-12-20", maxCandidates: 50 }, "2026-12-04");
        assert.ok(ok.ok);
        if (ok.ok) {
            assert.equal(ok.org, "St Mary's Hospital");
            assert.equal(ok.closesAt.toISOString(), "2026-12-20T18:30:00.000Z"); // midnight after the 20th, India time
        }
        assert.equal(checkBatchRequest({ org: "A", role: "nurse", closesOn: "2026-12-20", maxCandidates: 5 }, "2026-12-04").ok, false);
        assert.equal(checkBatchRequest({ org: "Apollo", role: "surgeon", closesOn: "2026-12-20", maxCandidates: 5 }, "2026-12-04").ok, false);
        assert.equal(checkBatchRequest({ org: "Apollo", role: "doctor", closesOn: "2026-12-03", maxCandidates: 5 }, "2026-12-04").ok, false);
        assert.equal(checkBatchRequest({ org: "Apollo", role: "doctor", closesOn: "2027-12-03", maxCandidates: 5 }, "2026-12-04").ok, false);
        assert.equal(checkBatchRequest({ org: "Apollo", role: "doctor", closesOn: "2026-12-04", maxCandidates: 0 }, "2026-12-04").ok, false);
        assert.equal(checkBatchRequest({ org: "Apollo", role: "doctor", closesOn: "2026-12-04", maxCandidates: 1 }, "2026-12-04").ok, true);
        assert.equal(endOfIndiaDay("2026-12-04").toISOString(), "2026-12-04T18:30:00.000Z");
    });

    it("says whether someone can join now", () => {
        const b = { active: true, closesAt: "2026-12-20T18:30:00.000Z", maxCandidates: 2 };
        const now = new Date("2026-12-10T10:00:00Z");
        assert.equal(batchState(b, 1, now), "open");
        assert.equal(batchState(b, 2, now), "full");
        assert.equal(batchState({ ...b, active: false }, 0, now), "off");
        assert.equal(batchState(b, 0, new Date("2026-12-20T18:30:00.000Z")), "closed");
    });

    it("signs the hospital's link, apart from a scorecard link", () => {
        const token = batchResultsToken(ID, secret);
        assert.equal(readBatchResultsToken(token, secret), ID);
        assert.equal(readBatchResultsToken(token, "other"), null);
        const [, sig] = token.split(".");
        assert.equal(readBatchResultsToken(`${Buffer.from("3f2b8c1e-9a4d-4c2b-8e7f-1a2b3c4d5e60").toString("base64url")}.${sig}`, secret), null);
        // a scorecard's signature never opens a batch
        assert.equal(readBatchResultsToken(reportToken("user_abc", "nurse", secret), secret), null);
    });

    const [a, b] = ASSESS_SETS.nurse.cases;
    const attempt = (caseId: string, score: number, at: string) => ({
        caseId,
        score,
        provisional: false,
        completedAt: at,
        feedback: { nursing: { bedside: { score, items: [], outcome: { stabilised: score >= 60 } }, handover: { percent: 80, points: [] }, scope: [] } },
    });
    const member = (userId: string, attempts: ReturnType<typeof attempt>[], extra: Partial<MemberIn> = {}): MemberIn => ({
        userId,
        joinedAt: "2026-12-05T04:00:00Z",
        name: userId,
        registration: null,
        email: `${userId}@example.invalid`,
        report: buildReport("nurse", attempts),
        fresh: new Map(),
        ...extra,
    });

    it("builds, orders and places the rows", () => {
        const rows = sortRows(
            [
                member("idle", []),
                member("half", [attempt(a.id, 90, "2026-12-05T05:00:00Z")]),
                member("late80", [attempt(a.id, 70, "2026-12-05T05:00:00Z"), attempt(b.id, 90, "2026-12-06T05:00:00Z")]),
                member("early80", [attempt(a.id, 90, "2026-12-05T05:00:00Z"), attempt(b.id, 70, "2026-12-05T06:00:00Z")], { fresh: new Map([[a.id, 3], [b.id, 1]]) }),
                member("top", [attempt(a.id, 95, "2026-12-05T05:00:00Z"), attempt(b.id, 55, "2026-12-05T06:00:00Z")], { fresh: null }),
            ].map(batchRow)
        );
        assert.deepEqual(rows.map((r) => r.userId), ["early80", "late80", "top", "half", "idle"]);
        assert.deepEqual(rows.map((r) => r.status), ["finished", "finished", "finished", "in_progress", "not_started"]);
        assert.equal(rows[0].restarts, 2);
        assert.equal(rows[2].restarts, null);
        assert.equal(rows[0].finishedAt, "2026-12-05T06:00:00Z");
        assert.equal(rows[2].allStabilised, false);
        assert.equal(rows[0].allStabilised, true);
        assert.deepEqual(rows[3].rounds, [90, null]);
        const place = places(rows);
        assert.deepEqual([...place.entries()], [["early80", 1], ["late80", 1], ["top", 3]]);
        assert.deepEqual(batchSummary(rows), { joined: 5, finished: 3, inProgress: 1, notStarted: 1, average: 78 });
    });

    it("writes a CSV a spreadsheet cannot be tricked by", () => {
        assert.equal(csvCell("=HYPERLINK(1)"), "'=HYPERLINK(1)");
        assert.equal(csvCell("+91 98"), "'+91 98");
        assert.equal(csvCell('Rao, "Anu"'), '"Rao, ""Anu"""');
        assert.equal(csvCell(null), "");
        assert.equal(indiaStamp("2026-12-04T08:35:00Z"), "2026-12-04 14:05");
        const rows = sortRows([member("=cmd", [attempt(a.id, 80, "2026-12-05T05:00:00Z"), attempt(b.id, 80, "2026-12-05T06:00:00Z")]), member("idle", [])].map(batchRow));
        const csv = batchCsv(rows, ASSESS_SETS.nurse.cases.map((c) => c.title), (u) => `https://x/${u}`);
        assert.equal(csv.charCodeAt(0), 0xfeff);
        const lines = csv.slice(1).trim().split(String.fromCharCode(13, 10));
        assert.equal(lines.length, 3);
        assert.match(lines[0], /^Place,Name,/);
        assert.equal(lines[1].split(",")[0], "1");
        assert.equal(lines[1].split(",")[1], "'=cmd");
        assert.match(lines[1], /,80,80,80,0,/);
        assert.ok(lines[2].endsWith(","), "no scorecard link for someone who has not played");
    });
});
