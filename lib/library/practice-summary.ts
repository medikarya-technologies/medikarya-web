import { buildDashboardStats, summariseAttempts, type AttemptRecord, type LibraryCase } from "./case-library";
import { computeMilestones, practiceStreak } from "./milestones";
import { isProvisionalAttempt } from "./attempt-quality";

export function isPracticeCase(caseId: string) {
    return !!caseId && !/^(nursing|assess)-/.test(caseId);
}

// Participation milestones include submitted cases awaiting a grade. Marks and XP require a final score.
export function hasFinalScore(row: AttemptRecord) {
    return Number.isFinite(row.score) && !isProvisionalAttempt(row);
}

export function practiceSummary(attempts: readonly AttemptRecord[], cases: readonly LibraryCase[]) {
    const practice = attempts.filter(row => isPracticeCase(row.case_id));
    const graded = practice.filter(hasFinalScore);
    const titles = new Map(cases.map(c => [c.id, c.title]));
    return {
        stats: buildDashboardStats(graded, id => titles.get(id), practiceStreak(practice).current),
        progress: summariseAttempts(graded),
        milestones: computeMilestones({ attempts: practice, cases }),
    };
}
