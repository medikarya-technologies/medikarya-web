import "server-only"

import { supabaseServer } from "@/lib/supabase/server"
import { indiaDay } from "@/lib/plans/limits"
import { NURSING_CASES, ASSESS_SETS, type AssessRole } from "./catalog"
import { decideTrainingStart, type TrainingDecision } from "./limits"

// Starts of training cases go in the same case_starts table as MBBS ones (the AI routes check it: lib/plans/access.ts),
// always with live = false, so they never use up the free plan's one live case. getPlanStatus leaves them out of the
// MBBS daily counts.

/** May this person open this training case now? If so, the start is recorded. */
export async function admitTrainingStart(userId: string, caseId: string): Promise<TrainingDecision> {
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
  return decision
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
