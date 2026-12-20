// Scores one bedside attempt from its event log, without saving it: the part of app/actions/evaluate.ts that
// turns what the student did into a result. Kept out of that "use server" file so its exports are not callable
// from the browser, and so scripts/rescore-provisional.ts scores exactly as the site does.
//
// Relative imports only: the scripts load it through ts-node, which does not know the "@/" alias.

import { EvaluationEngine } from "../../engine/evaluationEngine";
import { computeAssistance, scoreEncounter } from "../../engine/evaluation/DualScorer";
import { collectTextChecks, judgeTextChecks } from "../../engine/evaluation/rubricJudge";
import type { SimulationCaseConfig } from "../simulation/case-schema";
import { replayStudentEvents } from "../simulation/replay";
import { classicInputsFromEvents } from "../simulation/classic-inputs";
import { countBudgetedActions, type ClinicalEvent } from "../simulation/encounter-events";
import { BEDSIDE_SHARE, blendLiveScore, isLivePlanCase, scoreBedside } from "../simulation/live-plan";
import { judgeHandover, type WrittenHandover } from "../../engine/evaluation/handoverJudge";
import { NURSING_WEIGHTS, handoverPercent, nursingTotal, scopeIssues, type NursingRubric } from "./nursing";

type Config = SimulationCaseConfig & Record<string, any>;

/** Provisional estimates may be retained in feedback for admin diagnosis, but must not become a final mark or reward. */
export function scoreForPersistence(score: number, provisional: boolean): number | null {
    return provisional ? null : Math.round(score);
}

export function xpForScore(score: number, xpReward: number, provisional: boolean): number {
    // Multiply first: 29 / 100 * 50 becomes 14.499999999999998 and loses one XP.
    return provisional ? 0 : Math.round((score * xpReward) / 100);
}

/**
 * A classic case run at the bedside. The Clinical score is the classic evaluator's, from the case's own
 * `evaluation_config`; the Independent score is that minus what the student spent on assists. The event log is
 * replayed first, so assist prices and the record of what the student did are the server's, not the client's.
 */
export async function scoreClassicAttempt(config: Config, events: unknown, timeTaken: number) {
    const replayed = replayStudentEvents(config, events);
    const log: readonly ClinicalEvent[] = replayed.events;
    const inputs = classicInputsFromEvents(log);
    const result = await EvaluationEngine.evaluate(inputs.diagnosis, inputs.orderedTests, inputs.chatHistory, config);

    // A live case (one running on a live plan) is also scored on what was done at the bedside and when: the
    // ordinary scoring knows nothing about the tray or the clock. The two are blended in fixed shares.
    const consultationScore = Math.round(result.score);
    const bedside = isLivePlanCase(config) ? scoreBedside(config, config.live_plan, log) : null;
    if (bedside) {
        result.score = blendLiveScore(consultationScore, bedside.score);
        result.finalScore = result.score;
    }

    const assistance = computeAssistance(log);
    const clinicalScore = Math.round(result.score);
    const independentScore = Math.min(100, Math.max(0, clinicalScore - assistance.total));

    const firstOrderedAt: Record<string, number> = {};
    for (const e of log) if (e.type === "TEST_ORDERED" && !(e.testId in firstOrderedAt)) firstOrderedAt[e.testId] = e.timestamp;

    const simulation = {
        version: 2,
        scoring: "classic" as const,
        clinicalScore,
        independentScore,
        assistanceCost: assistance.total,
        assistance: assistance.lines,
        // only in a live case: what the bedside scored, and what the score would have been without it
        ...(bedside ? { bedside: { ...bedside, share: BEDSIDE_SHARE, consultationScore } } : {}),
        milestones: {
            firstOrderedAt,
            budgetedActions: countBudgetedActions(log),
            endedAt: log.length > 0 ? log[log.length - 1].timestamp : 0,
        },
        events: log,
        timeTaken,
    };

    const xpEarned = xpForScore(result.score, config.xpReward || 50, !!result.provisional);
    return { result, simulation, xpEarned };
}

/**
 * A nursing training case (lib/training/overlays.ts): the bedside, as for any live case, plus the nurse's handover
 * judged by the AI and a check that nothing needing a doctor's order was given before the doctor was told. Same
 * provisional rule as the MBBS examiner: if the AI fails, nothing final is saved and the nurse can submit again.
 */
export async function scoreNursingAttempt(config: Config, events: unknown, timeTaken: number) {
    const rubric = config.training_rubric as NursingRubric | undefined;
    if (!rubric || !isLivePlanCase(config)) throw new Error(`Case "${config.id}" is not a nursing case`);

    const replayed = replayStudentEvents(config, events);
    const log: readonly ClinicalEvent[] = replayed.events;
    const inputs = classicInputsFromEvents(log);
    const written: WrittenHandover = {
        concern: inputs.diagnosis.primaryDiagnosis ?? "",
        sbar: inputs.diagnosis.supportingFindings.join("\n"),
        plan: inputs.diagnosis.managementPlan,
    };

    const bedside = scoreBedside(config, config.live_plan, log);
    const labels = new Map(config.live_plan.treatments.map((t) => [t.id, t.label]));
    const issues = scopeIssues(log, rubric, (id) => labels.get(id) ?? id);
    const verdicts = await judgeHandover(rubric.handover, written);
    const provisional = verdicts === null;
    const percent = verdicts ? handoverPercent(rubric.handover, verdicts) : 0;
    const score = nursingTotal(bedside.score, percent, issues.length);

    const result = {
        score,
        finalScore: score,
        track: "nursing" as const,
        nursing: {
            bedside,
            handover: {
                percent,
                points: rubric.handover.map((p) => ({ ...p, met: verdicts ? verdicts[p.id] === true : null })),
            },
            scope: issues,
            weights: NURSING_WEIGHTS,
            written,
        },
        simulation: { version: 2, scoring: "nursing" as const, events: log, timeTaken },
        ...(provisional ? { provisional: true } : {}),
    };
    return { result, xpEarned: xpForScore(score, (config as Config).xpReward || 50, provisional) };
}

/**
 * A rubric case (the built-in trial case). What the student wrote is judged by the AI; if that fails the case's
 * phrases decide and the attempt is provisional (scripts/rescore-provisional.ts marks it again).
 */
export async function scoreRubricAttempt(config: Config, events: unknown, timeTaken: number) {
    const rubric = config.scoring_rubric;
    if (!rubric) throw new Error(`Case "${config.id}" has no scoring rubric`);

    const replayed = replayStudentEvents(config, events);
    const checks = collectTextChecks(config, replayed.events);
    const judgments = await judgeTextChecks(config, checks);
    const provisional = judgments === null && checks.length > 0;
    const scored = scoreEncounter(replayed.events, config, judgments ?? undefined);

    const baseXP = config.xpReward || 50;
    const xpEarned = xpForScore(scored.clinicalScore, baseXP, provisional);

    const investigation = scored.items.filter((i) => i.domain === "investigation_accuracy");
    const result = {
        // Top-level fields the rest of the app already understands. The headline score is Clinical;
        // the Independent score rides along in `simulation`.
        score: scored.clinicalScore,
        finalScore: scored.clinicalScore,
        isCorrect: scored.diagnosis.isCorrect,
        studentDiagnosis: scored.diagnosis.studentDiagnosis,
        correctDiagnosis: scored.diagnosis.groundTruth,
        testingScore: Math.round((scored.domains.investigation_accuracy / 100) * 20),
        reasoningScore: Math.round((scored.domains.clinical_reasoning / 100) * 30),
        historyScore: 0,
        diagnosisScore: scored.diagnosis.isCorrect ? 15 : 0,
        managementScore: Math.round((scored.domains.management / 100) * 10),
        safetyPenalty:
            scored.safetyIssues.length * (rubric.safety_penalty_points ?? 15) +
            scored.penalties.reduce((s, p) => s + p.points, 0),
        missedRedFlags: [] as string[],
        redFlagResolutions: [] as unknown[],
        feedback: {
            strengths: scored.didWell,
            improvements: scored.missed.map((m) => m.text),
            testingEfficiency: {
                appropriateTests: investigation.filter((i) => i.credit >= 0.5).length,
                unnecessaryTests: scored.penalties.filter((p) => p.domain === "investigation_accuracy").length,
                missedTests: investigation.filter((i) => i.credit < 0.5 && i.critical).map((i) => i.label),
            },
        },
        simulation: {
            version: 1,
            ...scored,
            events: replayed.events,
            timeTaken,
            // The AI's verdicts, kept so the score can be explained and replayed exactly.
            ...(judgments ? { textJudgments: judgments } : {}),
        },
        ...(provisional ? { provisional: true } : {}),
    };
    return { result, xpEarned };
}
