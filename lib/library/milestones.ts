// =========================
// lib/library/milestones.ts
// =========================
// Milestones: a few real things a student can have done, worked out from their attempts and the library, and
// nothing else (the mock Achievements page that used to be here invented its numbers). They are derived, not
// stored, so they are always true of the attempts and cannot go wrong; the one consequence is that a milestone
// about "every case" waits for a case that is added later.
//
// A "day" is an Indian calendar date, the same as the streak the dashboard keeps.
//
// Pure: no React, no I/O, no `@/` imports.

import { isProvisionalAttempt } from "./attempt-quality";
import { dateFrom, indiaDay } from "../date-time";

export type MilestoneId =
    | "first_case" | "cases_5" | "cases_10" | "cases_25"
    | "specialties_5" | "specialties_10" | "xp_250"
    | "streak_3" | "streak_7" | "score_80" | "score_90" | "specialty_complete" | "all_cases";

export interface AttemptLike {
    case_id: string;
    score: number | null;
    xp_earned?: number | null;
    created_at: string;
    provisional?: unknown;
}

export interface CaseLike {
    id: string;
    category: string;
}

export interface Milestone {
    id: MilestoneId;
    title: string;
    /** What it means, or (when earned) what did it. */
    detail: string;
    earned: boolean;
    /** ISO time of the attempt that earned it. */
    earnedAt?: string;
    /** How far along, while it is not earned: "2 of 3 days". */
    progress?: string;
    /** The same as 0 to 1, for a bar; left out once it is earned or when there is nothing to measure it against. */
    fraction?: number;
}

const DAY = 86_400_000;

const timestamp = (value: string) => dateFrom(value).getTime();
const valid = (a: AttemptLike): boolean => typeof a?.case_id === "string" && a.case_id !== "" && !Number.isNaN(timestamp(a.created_at));
const dayNumber = (iso: string): number => Date.parse(indiaDay(iso)) / DAY;

/** A run is still current through the next Indian day. Record when each length was first reached. */
export function practiceStreak(attempts: readonly { created_at: string }[], today = indiaDay()) {
    const firstOnDay = new Map<number, string>();
    for (const a of attempts) {
        const d = dayNumber(a.created_at);
        if (!Number.isFinite(d)) continue;
        const seen = firstOnDay.get(d);
        if (seen === undefined || timestamp(a.created_at) < timestamp(seen)) firstOnDay.set(d, a.created_at);
    }
    const days = [...firstOnDay.keys()].sort((x, y) => x - y);
    let run = 0;
    let best = 0;
    const earned = new Map<number, string>();
    days.forEach((d, i) => {
        run = i > 0 && d === days[i - 1] + 1 ? run + 1 : 1;
        best = Math.max(best, run);
        if (!earned.has(run)) earned.set(run, firstOnDay.get(d)!);
    });
    const last = days[days.length - 1];
    const current = last >= Date.parse(today) / DAY - 1 ? run : 0;
    const lastDay = last === undefined ? null : indiaDay(firstOnDay.get(last)!);
    return { current, best, lastDay, earned };
}

const earliest = (times: readonly string[]): string | undefined => (times.length ? [...times].sort((a, b) => timestamp(a) - timestamp(b))[0] : undefined);

export function computeMilestones({ attempts: all, cases }: { attempts: readonly AttemptLike[]; cases: readonly CaseLike[] }): Milestone[] {
    const attempts = all.filter(a => valid(a) && !/^(nursing|assess)-/.test(a.case_id));
    const out: Milestone[] = [];

    // first case
    const first = earliest(attempts.map((a) => a.created_at));
    out.push({ id: "first_case", title: "First case", detail: "You finished your first case.", earned: first !== undefined, earnedAt: first, progress: first === undefined ? "Finish any case" : undefined, fraction: first === undefined ? 0 : undefined });

    const { best, earned } = practiceStreak(attempts);
    for (const days of [3, 7] as const) {
        const earnedAt = earned.get(days);
        out.push({
            id: days === 3 ? "streak_3" : "streak_7",
            title: `${days}-day streak`,
            detail: `Practised ${days === 3 ? "three" : "seven"} days in a row.`,
            earned: earnedAt !== undefined,
            earnedAt,
            progress: earnedAt === undefined ? `Best run so far: ${best} of ${days} days` : undefined,
            fraction: earnedAt === undefined ? best / days : undefined,
        });
    }

    // Use the original crossing date even if an older attempt was claimed or regraded later.
    const graded = attempts.filter(a => Number.isFinite(a.score) && !isProvisionalAttempt(a))
        .sort((a, b) => timestamp(a.created_at) - timestamp(b.created_at));
    const categories = new Map(cases.map(c => [c.id, c.category?.trim()]));
    const completed = new Map<string, string>();
    const explored = new Map<string, string>();
    let xp = 0;
    let xpDate: string | undefined;
    let bestScore = 0;
    for (const a of graded) {
        if (!completed.has(a.case_id)) completed.set(a.case_id, a.created_at);
        const category = categories.get(a.case_id);
        if (category && !explored.has(category)) explored.set(category, a.created_at);
        xp += a.xp_earned ?? 0;
        if (xp >= 250 && !xpDate) xpDate = a.created_at;
        bestScore = Math.max(bestScore, a.score ?? 0);
    }
    function addGoal(id: MilestoneId, title: string, detail: string, value: number, target: number, earnedAt: string | undefined, progress: string) {
        out.push({ id, title, detail, earned: !!earnedAt, earnedAt,
            progress: earnedAt ? undefined : progress, fraction: earnedAt ? undefined : value / target });
    }
    for (const [target, title] of [[5, "Getting Started"], [10, "Double Digits"], [25, "Case Veteran"]] as const) {
        addGoal(`cases_${target}`, title, `You completed ${target} different cases.`, completed.size, target,
            [...completed.values()][target - 1], `${completed.size} of ${target} different cases`);
    }
    for (const [target, title] of [[5, "Clinical Explorer"], [10, "All-Rounder"]] as const) {
        addGoal(`specialties_${target}`, title, `You explored ${target} specialties.`, explored.size, target,
            [...explored.values()][target - 1], `${explored.size} of ${target} specialties`);
    }
    addGoal("xp_250", "Dedicated Learner", "You earned 250 XP.", xp, 250, xpDate, `${xp} of 250 XP`);
    for (const [target, title] of [[80, "Sharp Clinician"], [90, "A score of 90+"]] as const) {
        const progress = graded.length ? `Best so far: ${bestScore}${target === 80 ? " (goal 80)" : ""}`
            : attempts.length ? "Score pending review" : `Score ${target} or more on any case`;
        addGoal(`score_${target}`, title, `You scored ${target} or more on a case.`, bestScore, target,
            graded.find(a => (a.score ?? 0) >= target)?.created_at, progress);
    }

    // every case in a specialty, and every case
    const firstTried = new Map<string, string>();
    for (const a of attempts) {
        const seen = firstTried.get(a.case_id);
        if (seen === undefined || timestamp(a.created_at) < timestamp(seen)) firstTried.set(a.case_id, a.created_at);
    }
    const bySpecialty = new Map<string, CaseLike[]>();
    for (const c of cases) bySpecialty.set(c.category || "Other", [...(bySpecialty.get(c.category || "Other") ?? []), c]);

    const complete: Array<{ name: string; at: string }> = [];
    let closest: { name: string; tried: number; total: number } | undefined;
    for (const [name, list] of bySpecialty) {
        if (list.length < 2) continue;
        const tried = list.filter((c) => firstTried.has(c.id));
        if (tried.length === list.length) complete.push({ name, at: latest(list.map((c) => firstTried.get(c.id) as string)) });
        else if (!closest || tried.length / list.length > closest.tried / closest.total) closest = { name, tried: tried.length, total: list.length };
    }
    const names = complete.map((c) => c.name).sort();
    out.push({
        id: "specialty_complete",
        title: "Specialty complete",
        detail: names.length ? `You have tried every ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`} case.` : "Try every case in one specialty.",
        earned: complete.length > 0,
        earnedAt: earliest(complete.map((c) => c.at)),
        progress: complete.length === 0 && closest ? `Closest: ${closest.name}, ${closest.tried} of ${closest.total}` : undefined,
        fraction: complete.length === 0 && closest ? closest.tried / closest.total : undefined,
    });

    const testedAll = cases.length >= 3 && cases.every((c) => firstTried.has(c.id));
    const triedCount = cases.filter((c) => firstTried.has(c.id)).length;
    out.push({
        id: "all_cases",
        title: "Every case tried",
        detail: "You have tried every case in the library.",
        earned: testedAll,
        earnedAt: testedAll ? latest(cases.map((c) => firstTried.get(c.id) as string)) : undefined,
        progress: testedAll ? undefined : `${triedCount} of ${cases.length} cases`,
        fraction: testedAll || cases.length === 0 ? undefined : triedCount / cases.length,
    });

    return out;
}

function latest(times: readonly string[]): string {
    return [...times].sort((a, b) => timestamp(b) - timestamp(a))[0];
}

/** Newest unlocks first, then the closest goals. Ties keep their original order. */
export function groupMilestones(milestones: readonly Milestone[]) {
    const earned = milestones.filter(m => m.earned)
        .sort((a, b) => (b.earnedAt ? timestamp(b.earnedAt) : 0) - (a.earnedAt ? timestamp(a.earnedAt) : 0));
    const goals = milestones.filter(m => !m.earned)
        .sort((a, b) => (b.fraction ?? 0) - (a.fraction ?? 0));
    return { earned, goals };
}

/** The milestones `after` has and `before` did not: what one new attempt earned. */
export function newlyEarned(before: readonly Milestone[], after: readonly Milestone[]): Milestone[] {
    const had = new Set(before.filter((m) => m.earned).map((m) => m.id));
    return after.filter((m) => m.earned && !had.has(m.id));
}
