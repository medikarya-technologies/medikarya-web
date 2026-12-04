import "server-only"

import { cache } from "react"

import { supabaseServer } from "@/lib/supabase/server"
import { indiaDay } from "@/lib/plans/limits"
import { NURSING_CASES, ASSESS_SETS, type AssessRole } from "./catalog"
import { decideTrainingStart, type TrainingDecision } from "./limits"
import { buildReport, type SkillsReport } from "./report"
import { freshOpens, type OpenRow } from "./flow"

// Starts of training cases go in the same case_starts table as MBBS ones (the AI routes check it: lib/plans/access.ts),
// always with live = false, so they never use up the free plan's one live case. getPlanStatus leaves them out of the
// MBBS daily counts.

/**
 * May this person open this training case now? If so, the start is recorded. `resumed`: the browser says it is
 * carrying on with this case from where it stopped (only an assessment round keeps a record of that).
 */
export async function admitTrainingStart(userId: string, caseId: string, resumed = false): Promise<TrainingDecision> {
  const today = indiaDay()
  const [startsToday, finished] = await Promise.all([
    supabaseServer.from("case_starts").select("case_id").eq("clerk_user_id", userId).eq("day", today).like("case_id", "nursing-%"),
    supabaseServer.from("case_attempts").select("id").eq("user_id", userId).eq("case_id", caseId).not("score", "is", null).limit(1),
  ])
  if (startsToday.error) throw startsToday.error
  if (finished.error) throw finished.error

  const opened = new Set((startsToday.data ?? []).map((r) => r.case_id as string))
  const decision = decideTrainingStart(caseId, {
    nursingToday: opened.size,
    openedToday: opened.has(caseId),
    finishedBefore: (finished.data?.length ?? 0) > 0,
  })
  if (!decision.ok) return decision

  const { error } = await supabaseServer
    .from("case_starts")
    .upsert({ clerk_user_id: userId, case_id: caseId, live: false, day: today }, { onConflict: "clerk_user_id,case_id,day", ignoreDuplicates: true })
  if (error) throw error
  if (caseId.startsWith("assess-")) await recordAssessOpen(userId, caseId, resumed)
  return decision
}

// ── The assessment's own records (scripts/create_assessment_tables.sql) ──────
// Until that script is run the tables are missing: the assessment still runs, with the account's name on the
// scorecard and no count of openings, and the error is logged rather than shown.

export function missingTable(error: { code?: string; message?: string } | null): boolean {
  return !!error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message ?? ""))
}

async function recordAssessOpen(userId: string, caseId: string, resumed: boolean): Promise<void> {
  const { error } = await supabaseServer.from("assessment_opens").insert({ clerk_user_id: userId, case_id: caseId, resumed })
  if (error) console.error(missingTable(error) ? "assessment_opens is missing: run scripts/create_assessment_tables.sql" : "Could not record an assessment opening:", error.message)
}

/** Every opening of these rounds, or null when it cannot be read (then the scorecard says nothing about it). */
export async function assessOpens(userId: string, caseIds: readonly string[]): Promise<OpenRow[] | null> {
  const { data, error } = await supabaseServer.from("assessment_opens").select("case_id, resumed").eq("clerk_user_id", userId).in("case_id", [...caseIds])
  if (error) {
    console.error("Could not read assessment openings:", error.message)
    return null
  }
  return (data ?? []) as OpenRow[]
}

export interface Candidate {
  fullName: string
  registration: string | null
}

/**
 * The name the candidate gave for this assessment. `available` is false when the table cannot be read, so the
 * pages do not ask again and again for a name they cannot keep.
 */
export async function readCandidate(userId: string, role: AssessRole): Promise<{ candidate: Candidate | null; available: boolean }> {
  const { data, error } = await supabaseServer.from("assessment_candidates").select("full_name, registration").eq("clerk_user_id", userId).eq("role", role).maybeSingle()
  if (error) {
    console.error(missingTable(error) ? "assessment_candidates is missing: run scripts/create_assessment_tables.sql" : "Could not read the assessment candidate:", error.message)
    return { candidate: null, available: false }
  }
  return { candidate: data ? { fullName: data.full_name as string, registration: (data.registration as string | null) ?? null } : null, available: true }
}

export async function saveCandidate(userId: string, role: AssessRole, c: Candidate): Promise<boolean> {
  const { error } = await supabaseServer
    .from("assessment_candidates")
    .upsert({ clerk_user_id: userId, role, full_name: c.fullName, registration: c.registration, updated_at: new Date().toISOString() }, { onConflict: "clerk_user_id,role" })
  if (error) console.error("Could not save the assessment candidate:", error.message)
  return !error
}

/** The account's own name, as the sign-up gave it: what the Begin form starts from. */
export async function accountName(userId: string): Promise<string | null> {
  const { data } = await supabaseServer.from("user_profiles").select("full_name").eq("clerk_user_id", userId).maybeSingle()
  return ((data?.full_name as string | null) ?? "").trim() || null
}

export interface TrainingAttempt {
  caseId: string
  score: number | null
  provisional: boolean
  completedAt: string
  feedback: Record<string, any>
}

/** Every finished attempt this person has on these cases, oldest first. */
export async function trainingAttempts(userId: string, caseIds: readonly string[]): Promise<TrainingAttempt[]> {
  const { data, error } = await supabaseServer
    .from("case_attempts")
    .select("case_id, score, completed_at, feedback_json")
    .eq("user_id", userId)
    .in("case_id", [...caseIds])
    .order("completed_at", { ascending: true })
  if (error) throw error
  return (data ?? []).map((r: any) => ({
    caseId: r.case_id,
    score: r.score,
    provisional: !!r.feedback_json?.provisional,
    completedAt: r.completed_at,
    feedback: r.feedback_json ?? {},
  }))
}

export const nursingCaseIds = NURSING_CASES.map((c) => c.id)
export const assessCaseIds = (role: AssessRole) => ASSESS_SETS[role].cases.map((c) => c.id)

export interface Scorecard {
  report: SkillsReport
  name: string
  registration: string | null
  /** Fresh openings of each round; null when they cannot be read. */
  opens: Map<string, number> | null
}

/**
 * Everything a scorecard shows, read once per request (the page, its title and its preview image all ask). The name
 * is the one given at Begin, else the account's own.
 */
export const readScorecard = cache(async (userId: string, role: AssessRole): Promise<Scorecard> => {
  const ids = assessCaseIds(role)
  const [attempts, who, own, opens] = await Promise.all([trainingAttempts(userId, ids), readCandidate(userId, role), accountName(userId), assessOpens(userId, ids)])
  return {
    report: buildReport(role, attempts),
    name: who.candidate?.fullName ?? own ?? "Candidate",
    registration: who.candidate?.registration ?? null,
    opens: opens ? freshOpens(opens) : null,
  }
})
