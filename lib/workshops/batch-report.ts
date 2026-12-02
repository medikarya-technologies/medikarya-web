// The end-of-pilot report for a college: for one workshop-pass batch, case by case, how the batch did and where its
// marks went, plus the same picture across every case. This is what the outreach emails and the college one-pager
// promise ("a case-by-case report of where the batch lost marks").
//
// Each student's FIRST finished attempt at a case is what counts: it shows where the batch stood before retrying,
// which is what faculty want to teach to. The parts of a case and the missed red flags come from the same arithmetic
// as a student's own "Where you lose marks" (lib/library/skills.ts), so the two always agree. No student is named:
// the report goes to the college.
//
// Pure: no React, no I/O; lib/workshops/server.ts reads the rows, app/admin/passes/report draws it.

import { isProvisionalAttempt } from "../library/attempt-quality";
import { buildSkillProfile, type AttemptFeedback, type Gap, type SkillRow } from "../library/skills";

export interface ReportRow extends AttemptFeedback {
    user_id: string;
    score: number | null;
}

export interface CaseReport {
    caseId: string;
    title: string;
    students: number;
    /** Mean of the counted scores, 0-100. */
    average: number;
    /** Lowest and highest counted score. */
    low: number;
    high: number;
    /** Weakest part first. */
    skills: SkillRow[];
    /** Red flags and knowledge gaps missed most often, with how many of the batch missed each. */
    missed: Gap[];
    /** One line for the summary table: the weakest part, and the most-missed item when there is one. */
    lostMost: string;
}

export interface BatchReport {
    students: number;
    attempts: number;
    cases: CaseReport[];
    /** Across every counted attempt, weakest first. */
    skills: SkillRow[];
    missed: Gap[];
}

const pct = (n: number) => Math.round(n);

/** The first finished, final (not provisional) attempt of each student at each case, in finishing order. */
export function firstAttempts(rows: readonly ReportRow[]): ReportRow[] {
    const seen = new Set<string>();
    return rows
        .filter((r) => r && typeof r.user_id === "string" && typeof r.case_id === "string" && typeof r.score === "number" && !isProvisionalAttempt(r))
        .slice()
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .filter((r) => {
            const key = `${r.user_id}\u0000${r.case_id}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
}

export function lostMostLine(skills: readonly SkillRow[], missed: readonly Gap[]): string {
    const weakest = skills[0];
    const parts: string[] = [];
    if (weakest) parts.push(`${weakest.label} (${weakest.average}%)`);
    if (missed[0]) parts.push(`missed most: ${missed[0].label.toLowerCase()}`);
    return parts.join("; ") || "Not enough detail recorded";
}

/** Builds the report. `titles` maps case ids to the titles faculty should see; unknown ids get a plain fallback. */
export function buildBatchReport(rows: readonly ReportRow[], titles: ReadonlyMap<string, string>, missedLimit = 4): BatchReport {
    const counted = firstAttempts(rows);
    const byCase = new Map<string, ReportRow[]>();
    for (const r of counted) {
        const list = byCase.get(r.case_id) ?? [];
        list.push(r);
        byCase.set(r.case_id, list);
    }

    const cases: CaseReport[] = [...byCase].map(([caseId, list]) => {
        const scores = list.map((r) => r.score as number);
        const profile = buildSkillProfile(list, missedLimit);
        return {
            caseId,
            title: titles.get(caseId) ?? "A case no longer in the library",
            students: list.length,
            average: pct(scores.reduce((a, b) => a + b, 0) / scores.length),
            low: pct(Math.min(...scores)),
            high: pct(Math.max(...scores)),
            skills: profile.skills,
            missed: profile.gaps,
            lostMost: lostMostLine(profile.skills, profile.gaps),
        };
    });
    // Most played first: those cases say the most about the batch.
    cases.sort((a, b) => b.students - a.students || a.average - b.average || a.title.localeCompare(b.title));

    const all = buildSkillProfile(counted, 6);
    return {
        students: new Set(counted.map((r) => r.user_id)).size,
        attempts: counted.length,
        cases,
        skills: all.skills,
        missed: all.gaps,
    };
}

export interface BatchHighlights {
    /** Mean score over every counted attempt, 0-100. */
    average: number;
    /** The weakest part of a case across the batch, when one was scored. */
    weakest: SkillRow | null;
    /** The case with the lowest average, when the batch worked more than one. */
    hardest: CaseReport | null;
    /** The red flag or knowledge gap missed most often, with how many attempts missed it. */
    topMissed: Gap | null;
}

/**
 * The few lines a dean reads first ("What stands out"), taken straight from the report: the batch's average, its
 * weakest part, its hardest case and its most-missed red flag. null when no case has been finished.
 */
export function batchHighlights(report: BatchReport): BatchHighlights | null {
    if (report.attempts === 0) return null;
    const total = report.cases.reduce((sum, c) => sum + c.average * c.students, 0);
    const counted = report.cases.reduce((sum, c) => sum + c.students, 0);
    const hardest = report.cases.length > 1 ? [...report.cases].sort((a, b) => a.average - b.average || a.title.localeCompare(b.title))[0] : null;
    return {
        average: pct(total / counted),
        weakest: report.skills[0] ?? null,
        hardest,
        topMissed: report.missed[0] ?? null,
    };
}
