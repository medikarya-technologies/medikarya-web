// Hiring batches: a hospital or a recruiter sends one invite link (medikarya.in/training/join/<code>) to everyone
// it wants to test, and reads all of their results on one private page (medikarya.in/training/batch/<token>), with a
// CSV for its own spreadsheet. Made in Admin → Hiring batches (scripts/create_hiring_batches.sql).
//
// A batch adds nothing to the assessment itself: a candidate plays the same two rounds and gets the same scorecard,
// and the first finished attempt on each round counts, as everywhere (lib/training/report.ts). Joining only lets the
// hospital see it.
//
// Pure, so it is tested: the pages read the rows, this checks, signs, sorts and writes them out.

import { createHmac, timingSafeEqual } from "node:crypto"
import { joinCodeFor, cleanJoinCode } from "../plans/passes"
import type { AssessRole } from "./catalog"
import type { SkillsReport } from "./report"

export const BATCH_LIMITS = { orgChars: 80, minCandidates: 1, maxCandidates: 1000, defaultCandidates: 100, maxOpenDays: 180 } as const

const DAY_MS = 86_400_000
const IST_MS = 5.5 * 3_600_000

/** The invite code: the organisation's first real word and four random characters, as a workshop's ("apollo-4k7q"). */
export const batchCodeFor = (org: string, random?: () => number) => joinCodeFor(org, random)
export const cleanBatchCode = cleanJoinCode

// ── Making a batch ───────────────────────────────────────────────────────────

export interface BatchRequest {
  org: string
  role: string
  /** The last day candidates can join, YYYY-MM-DD in India. */
  closesOn: string
  maxCandidates: number
}

export type BatchCheck = { ok: true; org: string; role: AssessRole; closesAt: Date; maxCandidates: number } | { ok: false; error: string }

/** The midnight (India time) that ends this day. */
export function endOfIndiaDay(day: string): Date {
  return new Date(Date.parse(`${day}T00:00:00+05:30`) + DAY_MS)
}

/** `today` is India's date, YYYY-MM-DD (lib/plans/limits indiaDay). */
export function checkBatchRequest(r: BatchRequest, today: string): BatchCheck {
  const org = String(r.org ?? "").replace(/\s+/g, " ").trim()
  if (org.length < 2) return { ok: false, error: "Write the hospital's or the company's name." }
  if (org.length > BATCH_LIMITS.orgChars) return { ok: false, error: `Keep the name under ${BATCH_LIMITS.orgChars} characters.` }
  if (r.role !== "nurse" && r.role !== "doctor") return { ok: false, error: "Choose the assessment: staff nurse or junior doctor." }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.closesOn ?? "") || Number.isNaN(Date.parse(`${r.closesOn}T00:00:00+05:30`))) {
    return { ok: false, error: "Choose the last day candidates can join." }
  }
  if (r.closesOn < today) return { ok: false, error: "The last day to join has already passed." }
  const days = (Date.parse(`${r.closesOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS
  if (days > BATCH_LIMITS.maxOpenDays) return { ok: false, error: `A batch can stay open for up to ${BATCH_LIMITS.maxOpenDays} days.` }
  const max = Math.floor(Number(r.maxCandidates))
  if (!Number.isFinite(max) || max < BATCH_LIMITS.minCandidates || max > BATCH_LIMITS.maxCandidates) {
    return { ok: false, error: `Allow between ${BATCH_LIMITS.minCandidates} and ${BATCH_LIMITS.maxCandidates} candidates.` }
  }
  return { ok: true, org, role: r.role, closesAt: endOfIndiaDay(r.closesOn), maxCandidates: max }
}

// ── Can someone join now? ────────────────────────────────────────────────────

export type BatchState = "open" | "off" | "closed" | "full"

export function batchState(b: { active: boolean; closesAt: string; maxCandidates: number }, joined: number, now: Date = new Date()): BatchState {
  if (!b.active) return "off"
  if (now.getTime() >= Date.parse(b.closesAt)) return "closed"
  if (joined >= b.maxCandidates) return "full"
  return "open"
}

// ── The hospital's private link ──────────────────────────────────────────────
// Signed like a scorecard link, on the Supabase secret, with a purpose of its own so one can never pass for the other.

const PURPOSE = "training-batch:"
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(PURPOSE + payload).digest("base64url").slice(0, 24)
}

export function batchResultsToken(batchId: string, secret: string): string {
  const payload = Buffer.from(batchId).toString("base64url")
  return `${payload}.${sign(payload, secret)}`
}

export function readBatchResultsToken(token: string | undefined, secret: string | undefined): string | null {
  if (!token || !secret || token.length > 200) return null
  const [payload, signature] = token.split(".")
  if (!payload || !signature) return null
  const want = Buffer.from(sign(payload, secret))
  const got = Buffer.from(signature)
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null
  const id = Buffer.from(payload, "base64url").toString("utf8")
  return UUID.test(id) ? id : null
}

// ── The results table ────────────────────────────────────────────────────────

export interface MemberIn {
  userId: string
  joinedAt: string
  name: string
  registration: string | null
  email: string | null
  report: SkillsReport
  /** Fresh openings of each round (lib/training/flow freshOpens); null when they could not be read. */
  fresh: Map<string, number> | null
}

export type BatchStatus = "finished" | "in_progress" | "not_started"

export interface BatchRow {
  userId: string
  name: string
  registration: string | null
  email: string | null
  joinedAt: string
  status: BatchStatus
  roundsDone: number
  /** Each round's score, in order; null for a round not finished. */
  rounds: Array<number | null>
  overall: number | null
  /** Times a round was started again after leaving it; null when unknown. */
  restarts: number | null
  /** When the last round was finished. */
  finishedAt: string | null
  /** Where the patient got to: true if every round ended with the patient stabilised. */
  allStabilised: boolean | null
}

export function batchRow(m: MemberIn): BatchRow {
  const done = m.report.cases.filter((c) => c.done)
  const restarts = m.fresh ? m.report.cases.reduce((sum, c) => sum + Math.max(0, (m.fresh!.get(c.case.id) ?? 0) - 1), 0) : null
  const stabilised = m.report.cases.map((c) => c.stabilised)
  return {
    userId: m.userId,
    name: m.name,
    registration: m.registration,
    email: m.email,
    joinedAt: m.joinedAt,
    status: m.report.complete ? "finished" : done.length > 0 ? "in_progress" : "not_started",
    roundsDone: done.length,
    rounds: m.report.cases.map((c) => (c.done ? c.score : null)),
    overall: m.report.overall,
    restarts,
    finishedAt: m.report.complete ? done.map((c) => c.completedAt ?? "").sort().at(-1) || null : null,
    allStabilised: m.report.complete && stabilised.every((s) => s !== null) ? stabilised.every(Boolean) : null,
  }
}

const STATUS_ORDER: Record<BatchStatus, number> = { finished: 0, in_progress: 1, not_started: 2 }

/** Finished first, best overall first (an earlier finish breaks a tie); then those part way, then those not started. */
export function sortRows(rows: readonly BatchRow[]): BatchRow[] {
  return [...rows].sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      (b.overall ?? -1) - (a.overall ?? -1) ||
      b.roundsDone - a.roundsDone ||
      (a.finishedAt ?? "").localeCompare(b.finishedAt ?? "") ||
      a.joinedAt.localeCompare(b.joinedAt)
  )
}

/** Places among those who finished; the same overall shares a place. Undefined for anyone not finished. */
export function places(sorted: readonly BatchRow[]): Map<string, number> {
  const out = new Map<string, number>()
  let place = 0
  let last: number | null = null
  sorted.forEach((r, i) => {
    if (r.status !== "finished") return
    if (r.overall !== last) place = i + 1
    last = r.overall
    out.set(r.userId, place)
  })
  return out
}

export interface BatchSummary {
  joined: number
  finished: number
  inProgress: number
  notStarted: number
  /** The average overall of those who finished. */
  average: number | null
}

export function batchSummary(rows: readonly BatchRow[]): BatchSummary {
  const finished = rows.filter((r) => r.status === "finished")
  return {
    joined: rows.length,
    finished: finished.length,
    inProgress: rows.filter((r) => r.status === "in_progress").length,
    notStarted: rows.filter((r) => r.status === "not_started").length,
    average: finished.length ? Math.round(finished.reduce((s, r) => s + (r.overall ?? 0), 0) / finished.length) : null,
  }
}

export const STATUS_LABEL: Record<BatchStatus, string> = { finished: "Finished", in_progress: "Part way", not_started: "Not started" }

/** A time as India reads it: "2026-12-04 14:05". */
export function indiaStamp(iso: string | null): string {
  if (!iso) return ""
  const t = Date.parse(iso)
  return Number.isNaN(t) ? "" : new Date(t + IST_MS).toISOString().slice(0, 16).replace("T", " ")
}

/**
 * One CSV cell. Names and registration numbers are typed by candidates, so a cell that a spreadsheet would run as a
 * formula (=, +, -, @) is opened with an apostrophe and stays text.
 */
export function csvCell(value: string | number | null | undefined): string {
  let s = value === null || value === undefined ? "" : String(value)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function batchCsv(sorted: readonly BatchRow[], roundTitles: readonly string[], scorecardUrl: (userId: string) => string): string {
  const place = places(sorted)
  const head = ["Place", "Name", "Registration no. (as typed)", "Email", "Status", ...roundTitles.map((t, i) => `Round ${i + 1}: ${t}`), "Overall", "Rounds started again", "Joined (IST)", "Finished (IST)", "Scorecard"]
  const lines = sorted.map((r) =>
    [
      place.get(r.userId) ?? "",
      r.name,
      r.registration ?? "",
      r.email ?? "",
      STATUS_LABEL[r.status],
      ...r.rounds.map((s) => s ?? ""),
      r.overall ?? "",
      r.restarts ?? "",
      indiaStamp(r.joinedAt),
      indiaStamp(r.finishedAt),
      r.roundsDone > 0 ? scorecardUrl(r.userId) : "",
    ].map(csvCell).join(",")
  )
  // the byte-order mark makes Excel read the names as UTF-8
  return "﻿" + [head.map(csvCell).join(","), ...lines].join("\r\n") + "\r\n"
}
