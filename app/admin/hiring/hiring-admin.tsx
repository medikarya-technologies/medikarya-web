"use client"

// Admin → Hiring batches: make a batch, then copy its two links. The invite goes to the candidates; the results link
// only to the hospital, since anyone with it can read the results.

import { formatDateIST } from "@/lib/date-time";
import { useState, useTransition } from "react"
import Link from "next/link"
import { Check, Copy, ExternalLink, Loader2, Plus, Power, Send } from "lucide-react"
import { ASSESS_SETS } from "@/lib/training/catalog"
import type { BatchState, BATCH_LIMITS } from "@/lib/training/batches"
import type { Batch } from "@/lib/training/batch-server"
import { createBatchAction, setBatchActiveAction } from "./actions"

export type BatchView = Batch & { resultsPath: string | null }

const LABEL = "text-[11px] font-bold uppercase tracking-[0.1em] text-slate-500"
const field = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-[15px] outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200"
const primary = "inline-flex items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-[14.5px] font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
const quiet = "inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[13.5px] font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"

const day = (at: string | Date) => formatDateIST(at, { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })
/** A batch closes at midnight; the last day to join is the one before. */
const lastDay = (closesAt: string) => new Date(Date.parse(closesAt) - 1)

const STATE: Record<BatchState, { text: string; tone: string }> = {
  open: { text: "Open", tone: "bg-emerald-100 text-emerald-800" },
  full: { text: "Full", tone: "bg-amber-100 text-amber-900" },
  closed: { text: "Closed", tone: "bg-slate-200 text-slate-700" },
  off: { text: "Switched off", tone: "bg-red-100 text-red-800" },
}

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

// the limits come from the page: lib/training/batches.ts signs links with node:crypto, so it stays on the server
export function HiringAdmin({ batches, today, origin, limits }: { batches: BatchView[]; today: string; origin: string; limits: typeof BATCH_LIMITS }) {
  // the number box may be empty while it is retyped ("" rather than a 0 that would turn 50 into "050")
  const [form, setForm] = useState({ org: "", role: "nurse" as "nurse" | "doctor", closesOn: addDays(today, 14), maxCandidates: limits.defaultCandidates as number | "" })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [pending, start] = useTransition()

  const inviteUrl = (code: string) => `${origin}/training/join/${code}`

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(key)
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 2000)
    } catch {
      window.prompt("Copy this:", text)
    }
  }

  const make = () =>
    start(async () => {
      setBusy("new")
      setError(null)
      const r = await createBatchAction({ ...form, maxCandidates: Number(form.maxCandidates) || 0 })
      setBusy(null)
      if (r.ok) setForm({ ...form, org: "" })
      else setError(r.error)
    })

  const toggle = (b: BatchView) =>
    start(async () => {
      setBusy(b.id)
      const r = await setBatchActiveAction(b.id, !b.active)
      setBusy(null)
      if (!r.ok) setError(r.error)
    })

  const forHospital = (b: BatchView) =>
    [
      `MediKarya ${ASSESS_SETS[b.role].title.toLowerCase()} assessment for ${b.orgName}`,
      "",
      `Send this to your candidates (open until ${day(lastDay(b.closesAt))}):`,
      inviteUrl(b.code),
      "",
      "Your results page, for you only (anyone with this link can see the results):",
      `${origin}${b.resultsPath}`,
    ].join("\n")

  return (
    <div className="mt-8 space-y-10">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <header className="border-b border-slate-100 px-5 py-4">
          <p className={LABEL}>New</p>
          <h2 className="text-[19px] font-bold text-slate-900">Make a hiring batch</h2>
        </header>
        <div className="space-y-4 px-5 py-5">
          <label className="block text-[14px] font-medium text-slate-700">
            Hospital or company
            <input
              className={`${field} block sm:max-w-md`}
              value={form.org}
              onChange={(e) => setForm({ ...form, org: e.target.value })}
              placeholder="e.g. Sunrise Hospital, Faridabad"
              maxLength={limits.orgChars}
            />
            <span className="mt-1 block text-[12.5px] font-normal text-slate-500">Candidates see it on the invite: “{form.org.trim() || "Sunrise Hospital, Faridabad"} invites you to…”.</span>
          </label>

          <div className="flex flex-wrap gap-4">
            <fieldset>
              <legend className="text-[14px] font-medium text-slate-700">Assessment</legend>
              <div className="mt-1 flex gap-2">
                {(["nurse", "doctor"] as const).map((r) => (
                  <label
                    key={r}
                    className={`cursor-pointer rounded-lg border px-3 py-2 text-[14.5px] font-semibold ${form.role === r ? "border-sky-500 bg-sky-50 text-sky-900 ring-1 ring-sky-500" : "border-slate-300 text-slate-700 hover:border-slate-400"}`}
                  >
                    <input type="radio" name="role" className="sr-only" checked={form.role === r} onChange={() => setForm({ ...form, role: r })} />
                    {ASSESS_SETS[r].title}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block text-[14px] font-medium text-slate-700">
              Last day to join
              <input type="date" className={field} min={today} value={form.closesOn} onChange={(e) => setForm({ ...form, closesOn: e.target.value })} />
            </label>
            <label className="block w-40 text-[14px] font-medium text-slate-700">
              Up to candidates
              <input
                type="number"
                min={limits.minCandidates}
                max={limits.maxCandidates}
                className={field}
                value={form.maxCandidates}
                onChange={(e) => setForm({ ...form, maxCandidates: e.target.value === "" ? "" : Math.round(Number(e.target.value) || 0) })}
              />
            </label>
          </div>
          <p className="text-[13.5px] text-slate-600">
            Rounds: {ASSESS_SETS[form.role].cases.map((c, i) => `${i + 1}. ${c.title}`).join(" · ")}. Candidates who joined can finish after the last day; only joining stops.
          </p>
          <button type="button" className={primary} disabled={pending || form.org.trim().length < 2} onClick={make}>
            {busy === "new" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Make the batch
          </button>
          {error && <p className="rounded-lg bg-red-50 p-3 text-[14px] text-red-900">{error}</p>}
        </div>
      </section>

      <section>
        <p className={LABEL}>Made</p>
        <h2 className="text-[19px] font-bold text-slate-900">Hiring batches ({batches.length})</h2>
        {batches.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-slate-300 p-6 text-center text-slate-500">None yet.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {batches.map((b) => {
              const s = STATE[b.state]
              return (
                <li key={b.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-[16px] font-semibold text-slate-900">
                        {b.orgName}
                        <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${s.tone}`}>{s.text}</span>
                      </p>
                      <p className="mt-0.5 text-[14px] text-slate-600">
                        {ASSESS_SETS[b.role].title} · invite <span className="font-mono">/training/join/{b.code}</span>
                      </p>
                      <p className="mt-1 text-[13px] text-slate-500">
                        <span className="font-semibold text-slate-800">
                          {b.joined} of {b.maxCandidates}
                        </span>{" "}
                        joined · last day to join {day(lastDay(b.closesAt))} · made {day(b.createdAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <button type="button" className={quiet} onClick={() => void copy(`i-${b.id}`, inviteUrl(b.code))}>
                        {copied === `i-${b.id}` ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />} {copied === `i-${b.id}` ? "Copied" : "Invite link"}
                      </button>
                      {b.resultsPath && (
                        <>
                          <button type="button" className={quiet} onClick={() => void copy(`h-${b.id}`, forHospital(b))}>
                            {copied === `h-${b.id}` ? <Check className="h-4 w-4 text-emerald-600" /> : <Send className="h-4 w-4" />} {copied === `h-${b.id}` ? "Copied" : "Message for the hospital"}
                          </button>
                          <Link href={b.resultsPath} target="_blank" className={quiet}>
                            <ExternalLink className="h-4 w-4" /> Results
                          </Link>
                        </>
                      )}
                      <button type="button" className={`${quiet} ${b.active ? "text-red-700" : ""}`} disabled={pending} onClick={() => toggle(b)}>
                        {busy === b.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />} {b.active ? "Switch off" : "Switch on"}
                      </button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
