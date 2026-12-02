// The short survey students fill in at the end of a college pilot, and how their answers are summed up for the pilot
// report ("what the batch said"). Answers are checked by the same rules as the event feedback form
// (lib/events/feedback.ts) and stored in the same table, event_feedback (scripts/create_medventure_feedback.sql),
// under the event key "pilot:<the batch's pass reason>". The table's four rating columns hold this survey's own four
// questions, in the order of PILOT_RATINGS.
//
// Pure: no React, no I/O.

import { summariseFeedback, type Feedback, type FeedbackSummary, type RatingKey } from "../events/feedback"

/** Column (Feedback key) → the question students see. Only the first is required. */
export const PILOT_RATINGS: ReadonlyArray<{ key: RatingKey; label: string; short: string; required: boolean }> = [
  { key: "overall", label: "Overall, how useful was MediKarya for practising cases?", short: "Useful overall", required: true },
  { key: "roundOne", label: "Did the debrief show you clearly what you had missed?", short: "Debrief showed what was missed", required: false },
  { key: "roundTwo", label: "Would you keep using it before exams or postings?", short: "Would keep using it", required: false },
  { key: "realism", label: "How real did the patients feel?", short: "Patients felt real", required: false },
]

export const PILOT_PREFIX = "pilot:"

/** The event_feedback key for a batch, from its pass reason ("workshop: SGT 2023" → "pilot:workshop: SGT 2023"). */
export const pilotEventKey = (batchReason: string) => `${PILOT_PREFIX}${batchReason}`

export interface PilotAnswer extends Feedback {
  createdAt: string
}

export interface PilotSummary extends FeedbackSummary {
  /** Students' own words, newest first, at most `limit` of each. No names. */
  liked: string[]
  improve: string[]
  /** How many answers came from each year of study, most first. */
  years: Array<{ year: string; count: number }>
  /**
   * "Would you recommend it to a classmate?" (0 to 10) in words a college reads at a glance: how many gave 9 or 10,
   * and the average. The promoters-minus-detractors score (recommendScore) reads as failure to a dean when it is 0.
   */
  recommendHigh: number
  recommendAverage: number | null
}

export function summarisePilot(rows: readonly PilotAnswer[], limit = 6): PilotSummary {
  const newest = [...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const words = (pick: (r: PilotAnswer) => string) =>
    newest
      .map(pick)
      .map((t) => t.trim())
      .filter((t) => t.length >= 3)
      .slice(0, limit)
  const years = new Map<string, number>()
  for (const r of rows) if (r.studyYear) years.set(r.studyYear, (years.get(r.studyYear) ?? 0) + 1)
  const recommends = rows.map((r) => r.recommend).filter((n): n is number => typeof n === "number")
  return {
    ...summariseFeedback(rows),
    recommendHigh: recommends.filter((n) => n >= 9).length,
    recommendAverage: recommends.length ? Math.round((recommends.reduce((a, n) => a + n, 0) / recommends.length) * 10) / 10 : null,
    liked: words((r) => r.liked),
    improve: words((r) => r.improve),
    years: [...years].map(([year, count]) => ({ year, count })).sort((a, b) => b.count - a.count || a.year.localeCompare(b.year)),
  }
}
