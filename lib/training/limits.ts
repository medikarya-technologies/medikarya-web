// Who may open a training case (lib/training/catalog.ts). Kept apart from the MBBS plans (lib/plans/limits.ts): the
// training area is free for anyone signed in, with a daily cap on nursing practice to keep AI costs small, and each
// assessment case taken once.
//
// Pure: lib/training/server.ts reads the counts and records the start.

import { NURSING_CASES_PER_DAY, trackOf } from "./catalog"

export interface TrainingUsage {
  /** Different nursing practice cases opened today. */
  nursingToday: number
  /** This case was already opened today (a refresh or a resume costs nothing). */
  openedToday: boolean
  /** A finished attempt on this case exists. */
  finishedBefore: boolean
}

export type TrainingDecision = { ok: true } | { ok: false; message: string }

export function decideTrainingStart(caseId: string, usage: TrainingUsage): TrainingDecision {
  const track = trackOf(caseId)
  if (track === null) return { ok: false, message: "This is not a training case." }
  if (track === "assess") {
    // The report uses the first attempt, so a second one would only cost AI and change nothing.
    if (usage.finishedBefore) return { ok: false, message: "You have already done this part of the assessment. Your report has your result." }
    return { ok: true }
  }
  if (usage.openedToday) return { ok: true }
  if (usage.nursingToday >= NURSING_CASES_PER_DAY) {
    return { ok: false, message: `You have opened ${NURSING_CASES_PER_DAY} practice cases today. More open tomorrow.` }
  }
  return { ok: true }
}
