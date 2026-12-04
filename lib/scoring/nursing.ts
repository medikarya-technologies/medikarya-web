// How a nursing training case is marked (lib/training/overlays.ts). Three parts:
//   - Acting in time: the bedside score of the MBBS live plan, unchanged (were the essential treatments given in time,
//     was anything harmful given). The nurse's own call for help counts here too.
//   - Handover: the share of the handover points the nurse's words meet (engine/evaluation/handoverJudge.ts).
//   - Within your role: points off for each treatment that needs a doctor's order, given before the doctor was told.
// Pure: score-attempt.ts reads the log and calls the AI; this only adds up.

import type { ClinicalEvent } from "../simulation/encounter-events";
import { REFUSED_PREFIX } from "../simulation/live-plan";

export const NURSING_WEIGHTS = { bedside: 0.5, handover: 0.5 } as const;
/** Points off for each treatment given before it was ordered, up to SCOPE_PENALTY_CAP. */
export const SCOPE_PENALTY = 10;
export const SCOPE_PENALTY_CAP = 20;

export interface NursingRubric {
    doctorCalledBy: string[];
    scopes: Record<string, "own" | "protocol" | "order">;
    handover: Array<{ id: string; lookingFor: string; part: string }>;
}

export interface ScopeIssue {
    id: string;
    label: string;
    at_minutes: number;
    /** When the doctor was told, if they ever were. */
    doctor_called_at: number | null;
}

const toMinutes = (seconds: number) => Math.round((seconds / 60) * 10) / 10;

/** Each "order" treatment whose first dose came before anyone was asked to come (or with nobody ever called). */
export function scopeIssues(events: readonly ClinicalEvent[], rubric: NursingRubric, labelOf: (id: string) => string): ScopeIssue[] {
    const firstGiven = new Map<string, number>();
    for (const e of events) {
        // an attempt the bedside refused (no IV line yet, say) never reached the patient, so it is not held against her
        if (e.type === "INTERVENTION_GIVEN" && !e.consequence.startsWith(REFUSED_PREFIX) && !firstGiven.has(e.action)) firstGiven.set(e.action, e.timestamp);
    }
    const calls = rubric.doctorCalledBy.map((id) => firstGiven.get(id)).filter((t): t is number => t !== undefined);
    const calledAt = calls.length > 0 ? Math.min(...calls) : null;
    const issues: ScopeIssue[] = [];
    for (const [id, at] of firstGiven) {
        if (rubric.scopes[id] !== "order") continue;
        // given in the same moment as the call still counts as before it: the order cannot have come yet
        if (calledAt === null || at <= calledAt) {
            issues.push({ id, label: labelOf(id), at_minutes: toMinutes(at), doctor_called_at: calledAt === null ? null : toMinutes(calledAt) });
        }
    }
    return issues.sort((a, b) => a.at_minutes - b.at_minutes);
}

export function nursingTotal(bedside: number, handoverPercent: number, issues: number): number {
    const blended = NURSING_WEIGHTS.bedside * bedside + NURSING_WEIGHTS.handover * handoverPercent;
    const penalty = Math.min(SCOPE_PENALTY_CAP, SCOPE_PENALTY * issues);
    return Math.max(0, Math.min(100, Math.round(blended - penalty)));
}

export function handoverPercent(points: readonly { id: string }[], verdicts: Record<string, boolean>): number {
    if (points.length === 0) return 100;
    return Math.round((100 * points.filter((p) => verdicts[p.id] === true).length) / points.length);
}
