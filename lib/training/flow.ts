// The skills assessment as one continuous run (/training/assess/<role>): Begin, round 1, round 2, then the scorecard.
// The rounds go in order, so every candidate meets the same patients in the same order, and a round that has been
// opened is not something to look at first and come back to: opening it fresh again is counted, and the scorecard
// says so.
//
// Pure: the pages and the start route read the attempts, the candidate and the openings; this decides from them.

import { ASSESS_SETS, type AssessRole, type TrainingCase } from "./catalog"

/** The round to play next: the first one without a finished attempt. Null when every round is done. */
export function nextRound(role: AssessRole, doneIds: ReadonlySet<string>): TrainingCase | null {
  return ASSESS_SETS[role].cases.find((c) => !doneIds.has(c.id)) ?? null
}

export const setPath = (role: AssessRole) => `/training/assess/${role}`
export const roundPath = (c: TrainingCase) => `/training/assess/play/${c.id}`
/** Goes on to the scorecard's shareable link (the route works it out on the server, where the signing key is). */
export const scorecardPath = (role: AssessRole) => `/training/assess/${role}/scorecard`

/**
 * May this round's briefing be shown? Only when it is the next round, and only after Begin (so the name on the
 * scorecard is settled). `begun` is true when the candidate pressed Begin, or when that cannot be told (the tables
 * are not there yet), so the assessment never locks itself.
 */
export function gateRound(role: AssessRole, caseId: string, doneIds: ReadonlySet<string>, begun: boolean): { ok: true } | { redirect: string } {
  const next = nextRound(role, doneIds)
  if (!next) return { redirect: scorecardPath(role) }
  if (!begun && doneIds.size === 0) return { redirect: setPath(role) }
  if (next.id !== caseId) return { redirect: roundPath(next) }
  return { ok: true }
}

/** Where to go when a round is locked in: the next round's briefing, or the scorecard after the last one. */
export function afterRound(caseId: string): { href: string; label: string; last: boolean } | null {
  for (const set of Object.values(ASSESS_SETS)) {
    const i = set.cases.findIndex((c) => c.id === caseId)
    if (i < 0) continue
    const next = set.cases[i + 1]
    return next ? { href: roundPath(next), label: `Go to round ${i + 2}`, last: false } : { href: scorecardPath(set.role), label: "See your scorecard", last: true }
  }
  return null
}

export interface OpenRow {
  case_id: string
  resumed: boolean
}

/** How many times each round was opened fresh (not carried on from where it stopped on the same device). */
export function freshOpens(rows: readonly OpenRow[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const r of rows) if (!r.resumed) out.set(r.case_id, (out.get(r.case_id) ?? 0) + 1)
  return out
}

/** The scorecard's line about a round that was started more than once; null when it was started once. */
export function restartNote(fresh: number | undefined): string | null {
  if (!fresh || fresh <= 1) return null
  const again = fresh - 1
  return `Started again ${again === 1 ? "once" : `${again} times`} after leaving the round, so the candidate had seen this patient before the attempt that counts.`
}

// ── The name on the scorecard ──────────────────────────────────────────────

export const NAME_MAX = 80
export const REGISTRATION_MAX = 40

/** A name as typed, tidied: spaces collapsed. Null when it is too short or too long to be a name. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null
  const s = raw.replace(/\s+/g, " ").trim()
  if (s.length < 2 || s.length > NAME_MAX) return null
  // at least one letter, in any script
  if (!/\p{L}/u.test(s)) return null
  return s
}

/** A registration number as typed (optional): empty is null; letters, digits and a few separators only. */
export function cleanRegistration(raw: unknown): string | null | false {
  if (raw == null) return null
  if (typeof raw !== "string") return false
  const s = raw.replace(/\s+/g, " ").trim()
  if (s === "") return null
  if (s.length > REGISTRATION_MAX || !/^[\p{L}\p{N} ./\-]+$/u.test(s)) return false
  return s
}
