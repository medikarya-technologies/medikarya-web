import "server-only"

import { supabaseServer } from "@/lib/supabase/server"
import { PASS_REASON_PREFIX } from "@/lib/plans/passes"
import type { Feedback } from "@/lib/events/feedback"
import { pilotEventKey, type PilotAnswer } from "./pilot-survey"

// Reading and saving the end-of-pilot survey (lib/workshops/pilot-survey.ts has the questions and the summary).

const COLUMNS = "overall, round_one, round_two, realism, recommend, study_year, liked, improve, contact_ok, created_at"

const fromRow = (row: Record<string, unknown>): PilotAnswer => ({
  overall: Number(row.overall),
  roundOne: (row.round_one as number | null) ?? null,
  roundTwo: (row.round_two as number | null) ?? null,
  realism: (row.realism as number | null) ?? null,
  recommend: (row.recommend as number | null) ?? null,
  studyYear: (row.study_year as PilotAnswer["studyYear"]) ?? null,
  liked: (row.liked as string | null) ?? "",
  improve: (row.improve as string | null) ?? "",
  contactOk: row.contact_ok === true,
  createdAt: String(row.created_at),
})

export interface PilotMembership {
  userId: string
  email: string
  /** The batch's pass reason ("workshop: <name>") and its name. */
  reason: string
  name: string
}

/**
 * The workshop batch a signed-in student belongs to, by the email on their account: the most recently started one
 * if they were in several. Null for anyone not on a college pass, so one survey link works for every college.
 */
export async function pilotMembership(userId: string | null): Promise<PilotMembership | null> {
  if (!userId) return null
  const { data: profile } = await supabaseServer.from("user_profiles").select("email").eq("clerk_user_id", userId).maybeSingle()
  const email = typeof profile?.email === "string" ? profile.email.toLowerCase() : ""
  if (!email) return null
  const { data, error } = await supabaseServer
    .from("plan_grants")
    .select("reason, starts_at")
    .eq("email", email)
    .like("reason", `${PASS_REASON_PREFIX}%`)
    .order("starts_at", { ascending: false })
    .limit(1)
  if (error || !data?.length) return null
  const reason = String(data[0].reason)
  return { userId, email, reason, name: reason.slice(PASS_REASON_PREFIX.length) }
}

export async function myPilotAnswer(m: PilotMembership): Promise<PilotAnswer | null> {
  const { data, error } = await supabaseServer.from("event_feedback").select(COLUMNS).eq("event_key", pilotEventKey(m.reason)).eq("clerk_user_id", m.userId).maybeSingle()
  if (error) throw error
  return data ? fromRow(data) : null
}

/** One answer per student per batch: sending again replaces the earlier one. */
export async function savePilotAnswer(m: PilotMembership, f: Feedback): Promise<void> {
  const { error } = await supabaseServer.from("event_feedback").upsert(
    {
      event_key: pilotEventKey(m.reason),
      clerk_user_id: m.userId,
      email: m.email,
      overall: f.overall,
      round_one: f.roundOne,
      round_two: f.roundTwo,
      realism: f.realism,
      recommend: f.recommend,
      study_year: f.studyYear,
      liked: f.liked || null,
      improve: f.improve || null,
      contact_ok: f.contactOk,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "event_key,clerk_user_id" }
  )
  if (error) throw error
}

/** Every answer from one batch, for its pilot report. Empty if the table cannot be read. */
export async function pilotAnswersOf(batchReason: string): Promise<PilotAnswer[]> {
  const { data, error } = await supabaseServer.from("event_feedback").select(COLUMNS).eq("event_key", pilotEventKey(batchReason))
  if (error) {
    console.error("Could not read pilot survey answers:", error.message)
    return []
  }
  return (data ?? []).map(fromRow)
}
