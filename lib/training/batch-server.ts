import "server-only"

import { supabaseServer } from "@/lib/supabase/server"
import { ASSESS_SETS, type AssessRole } from "./catalog"
import { buildReport } from "./report"
import { freshOpens, type OpenRow } from "./flow"
import { batchCodeFor, batchRow, batchState, sortRows, type BatchCheck, type BatchRow, type BatchState } from "./batches"
import { assessCaseIds, missingTable, type TrainingAttempt } from "./server"

// Reading and writing hiring batches (lib/training/batches.ts, scripts/create_hiring_batches.sql). Until that script
// is run the admin page says so and the invite and results pages say the link does not work.

export interface Batch {
  id: string
  code: string
  orgName: string
  role: AssessRole
  maxCandidates: number
  closesAt: string
  active: boolean
  createdAt: string
  joined: number
  state: BatchState
}

const COLUMNS = "id, code, org_name, role, max_candidates, closes_at, active, created_at"

function toBatch(r: any, joined: number): Batch {
  const b = {
    id: r.id as string,
    code: r.code as string,
    orgName: r.org_name as string,
    role: r.role as AssessRole,
    maxCandidates: r.max_candidates as number,
    closesAt: r.closes_at as string,
    active: !!r.active,
    createdAt: r.created_at as string,
    joined,
  }
  return { ...b, state: batchState(b, joined) }
}

async function joinedCount(batchId: string): Promise<number> {
  const { count, error } = await supabaseServer.from("assessment_batch_members").select("clerk_user_id", { count: "exact", head: true }).eq("batch_id", batchId)
  if (error) throw error
  return count ?? 0
}

/** Every batch, newest first, with how many have joined. `available` is false until the SQL has been run. */
export async function listBatches(): Promise<{ available: boolean; batches: Batch[] }> {
  const { data, error } = await supabaseServer.from("assessment_batches").select(COLUMNS).order("created_at", { ascending: false })
  if (error) {
    if (missingTable(error)) return { available: false, batches: [] }
    throw error
  }
  const counts = await Promise.all((data ?? []).map((r: any) => joinedCount(r.id)))
  return { available: true, batches: (data ?? []).map((r: any, i) => toBatch(r, counts[i])) }
}

export async function createBatch(b: Extract<BatchCheck, { ok: true }>, adminId: string): Promise<Batch> {
  // a new random ending if the first one happens to be taken
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = {
      code: batchCodeFor(b.org),
      org_name: b.org,
      role: b.role,
      max_candidates: b.maxCandidates,
      closes_at: b.closesAt.toISOString(),
      active: true,
      created_by: adminId,
    }
    const { data, error } = await supabaseServer.from("assessment_batches").insert(row).select(COLUMNS).single()
    if (!error) return toBatch(data, 0)
    if (error.code !== "23505") throw error
  }
  throw new Error("Could not make a new invite link. Try again.")
}

export async function setBatchActive(id: string, active: boolean): Promise<void> {
  const { error } = await supabaseServer.from("assessment_batches").update({ active }).eq("id", id)
  if (error) throw error
}

async function readBatch(column: "id" | "code", value: string): Promise<Batch | null> {
  const { data, error } = await supabaseServer.from("assessment_batches").select(COLUMNS).eq(column, value).maybeSingle()
  if (error) {
    if (missingTable(error)) return null
    throw error
  }
  return data ? toBatch(data, await joinedCount(data.id)) : null
}

export const batchByCode = (code: string) => readBatch("code", code)
export const batchById = (id: string) => readBatch("id", id)

export async function isMember(batchId: string, userId: string): Promise<boolean> {
  const { data, error } = await supabaseServer.from("assessment_batch_members").select("batch_id").eq("batch_id", batchId).eq("clerk_user_id", userId).maybeSingle()
  if (error) throw error
  return !!data
}

export type JoinBatchResult = { ok: true; role: AssessRole } | { ok: false; error: string }

const CLOSED_MESSAGE: Record<Exclude<BatchState, "open">, string> = {
  off: "This invite has been switched off. Ask whoever sent it to you.",
  closed: "This invite has closed. Ask whoever sent it to you if you still need to take it.",
  full: "Everyone this invite was made for has joined, so it is full. Ask whoever sent it to you.",
}

/** Puts this account in the batch, if it is open. Joining twice is fine (and allowed after it closes). */
export async function joinBatch(code: string, userId: string): Promise<JoinBatchResult> {
  const batch = await batchByCode(code)
  if (!batch) return { ok: false, error: "This invite link does not work. Check the link you were sent." }
  if (await isMember(batch.id, userId)) return { ok: true, role: batch.role }
  if (batch.state !== "open") return { ok: false, error: CLOSED_MESSAGE[batch.state] }
  const { error } = await supabaseServer
    .from("assessment_batch_members")
    .upsert({ batch_id: batch.id, clerk_user_id: userId }, { onConflict: "batch_id,clerk_user_id", ignoreDuplicates: true })
  if (error) throw error
  return { ok: true, role: batch.role }
}

/** The organisations this account is taking the role's assessment for (shown on the assessment's own page). */
export async function batchesOf(userId: string, role: AssessRole): Promise<string[]> {
  const { data, error } = await supabaseServer.from("assessment_batch_members").select("batch_id").eq("clerk_user_id", userId)
  if (error || !data?.length) return []
  const { data: batches } = await supabaseServer
    .from("assessment_batches")
    .select("org_name")
    .in("id", data.map((r) => r.batch_id))
    .eq("role", role)
  return [...new Set((batches ?? []).map((b) => b.org_name as string))]
}

// ── The results ──────────────────────────────────────────────────────────────

function chunks<T>(list: readonly T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
  return out
}

/**
 * Every candidate in the batch, as rows for the hospital: their scorecard as it stands, sorted. Accounts are read in
 * groups of 100, so a long list of ids never makes a request too long.
 */
export async function batchResults(batch: Batch): Promise<BatchRow[]> {
  const { data: members, error } = await supabaseServer
    .from("assessment_batch_members")
    .select("clerk_user_id, joined_at")
    .eq("batch_id", batch.id)
    .order("joined_at", { ascending: true })
    .limit(2000)
  if (error) throw error
  if (!members?.length) return []

  const caseIds = assessCaseIds(batch.role)
  const attempts = new Map<string, TrainingAttempt[]>()
  const named = new Map<string, { fullName: string; registration: string | null }>()
  const profiles = new Map<string, { name: string | null; email: string | null }>()
  const opens = new Map<string, OpenRow[]>()
  let opensReadable = true

  for (const ids of chunks(members.map((m) => m.clerk_user_id as string), 100)) {
    const [a, c, p, o] = await Promise.all([
      supabaseServer.from("case_attempts").select("user_id, case_id, score, completed_at, feedback_json").in("user_id", ids).in("case_id", caseIds).order("completed_at", { ascending: true }),
      supabaseServer.from("assessment_candidates").select("clerk_user_id, full_name, registration").in("clerk_user_id", ids).eq("role", batch.role),
      supabaseServer.from("user_profiles").select("clerk_user_id, full_name, email").in("clerk_user_id", ids),
      supabaseServer.from("assessment_opens").select("clerk_user_id, case_id, resumed").in("clerk_user_id", ids).in("case_id", caseIds),
    ])
    if (a.error) throw a.error
    for (const r of a.data ?? []) {
      const list = attempts.get(r.user_id) ?? []
      list.push({ caseId: r.case_id, score: r.score, provisional: !!(r.feedback_json as any)?.provisional, completedAt: r.completed_at, feedback: (r.feedback_json as any) ?? {} })
      attempts.set(r.user_id, list)
    }
    for (const r of c.data ?? []) named.set(r.clerk_user_id, { fullName: r.full_name, registration: r.registration ?? null })
    for (const r of p.data ?? []) profiles.set(r.clerk_user_id, { name: ((r.full_name as string | null) ?? "").trim() || null, email: (r.email as string | null) ?? null })
    if (o.error) opensReadable = false
    for (const r of o.data ?? []) {
      const list = opens.get(r.clerk_user_id) ?? []
      list.push({ case_id: r.case_id, resumed: r.resumed })
      opens.set(r.clerk_user_id, list)
    }
  }

  return sortRows(
    members.map((m) => {
      const id = m.clerk_user_id as string
      const given = named.get(id)
      const profile = profiles.get(id)
      return batchRow({
        userId: id,
        joinedAt: m.joined_at as string,
        name: given?.fullName ?? profile?.name ?? "Name not given",
        registration: given?.registration ?? null,
        email: profile?.email ?? null,
        report: buildReport(batch.role, attempts.get(id) ?? []),
        fresh: opensReadable ? freshOpens(opens.get(id) ?? []) : null,
      })
    })
  )
}

export const roundTitles = (role: AssessRole) => ASSESS_SETS[role].cases.map((c) => c.title)
