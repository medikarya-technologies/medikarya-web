"use client"

// One training case: a short briefing, then the bedside (the same encounter the MBBS cases use, which switches to the
// nursing handover and debrief, or the assessment's "done" screen, from the case's own fields). Starting goes through
// the start route like any case, which applies the training limits (lib/training/limits.ts). An encounter left half
// way is kept on this device, so Start carries on where it stopped.
//
// The two briefings look different on purpose (training-shell.tsx says why): a nurse gets a calm card with the bed,
// the patient and the four steps of a shift; a candidate gets the front page of a timed paper, the round, the clock
// and the rules, and a button that says what it does: it starts the clock.
//
// The bedside's code is large and only needed after the button, so it is not in this page's first load; it is
// fetched in the background once the briefing is on screen, and a skeleton of the bedside stands in while the case
// starts.

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertTriangle, ArrowLeft, Clock, MapPin, Play, Timer } from "lucide-react"
import { ASSESS_BUTTON, NURSE_BUTTON, TrainingShell } from "./training-shell"
import { BedsideSkeleton } from "./training-skeletons"
import { LazyMonitor } from "./lazy-monitor"
import { SHIFT_STEPS } from "./nurse-ui"
import { Face } from "./faces"
import { RoundTrack } from "./assess-ui"
import { ASSESS_SETS, NURSING_CASES, assessRoleOf, type TrainingCase } from "@/lib/training/catalog"
import { simStorageKey } from "@/lib/simulation/resume"

const loadBedside = () => import("@/components/cases/case-interaction")
// the encounter itself sits one more step down (case-interaction.tsx loads it on demand), so warm that too
const loadEncounter = () => import("@/components/cases/simulation-interaction")

const CaseInteraction = dynamic(() => loadBedside().then((m) => m.CaseInteraction), { ssr: false, loading: () => <BedsideSkeleton /> })

const patientLine = (c: TrainingCase) => `${c.patient.age}-year-old ${c.patient.gender === "Female" ? "woman" : "man"}`

/**
 * `steps`: for a nursing case, one line for each of the shift's four steps (Look, Act, Call, Hand over), then
 * optionally a closing note; for an assessment, the rules in order. `progress`: for an assessment, which rounds are
 * done, for the track at the top.
 */
export function TrainingPlayer({
  trainingCase: c,
  backHref,
  backLabel,
  steps,
  progress,
}: {
  trainingCase: TrainingCase
  backHref: string
  backLabel: string
  steps: string[]
  progress?: boolean[]
}) {
  const router = useRouter()
  const [caseData, setCaseData] = useState<any>(null)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const role = assessRoleOf(c.id)

  // fetch the bedside's code while the briefing is being read, when the browser has nothing else to do
  useEffect(() => {
    const warm = () => {
      loadBedside().catch(() => {})
      loadEncounter().catch(() => {})
    }
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(warm, { timeout: 3000 })
      return () => window.cancelIdleCallback(id)
    }
    const t = setTimeout(warm, 1500)
    return () => clearTimeout(t)
  }, [])

  const start = async () => {
    setStarting(true)
    setError(null)
    try {
      // An assessment round this browser already has open is carried on, not started again: say which, so the
      // scorecard can tell a candidate who came back to it from one who began it afresh (lib/training/flow.ts).
      let resumed = false
      try {
        resumed = localStorage.getItem(simStorageKey(c.id)) !== null
      } catch {
        /* storage blocked: nothing to carry on with */
      }
      const res = await fetch(`/api/cases/${c.id}/start`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resumed }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data?.error || "This case would not open. Please try again.")
        return
      }
      setCaseData(data)
    } catch {
      setError("This case would not open. Check your connection and try again.")
    } finally {
      setStarting(false)
    }
  }

  if (caseData) return <CaseInteraction caseData={caseData} onExit={() => router.push(backHref)} />
  // while the case starts on the server: the bedside's shape, not a spinner on the briefing
  if (starting) return <BedsideSkeleton />

  const back = (
    <Link href={backHref} className="mb-6 inline-flex items-center gap-1.5 rounded-md text-[14px] font-medium text-enc-ink-2 outline-none hover:text-enc-ink focus-visible:ring-2 focus-visible:ring-brand-300">
      <ArrowLeft className="h-4 w-4" /> {backLabel}
    </Link>
  )
  const problem = error && <p className="mt-5 rounded-xl bg-enc-crit-soft p-3 text-[14px] text-enc-crit">{error}</p>

  if (role) {
    const set = ASSESS_SETS[role]
    const round = set.cases.findIndex((x) => x.id === c.id) + 1
    return (
      <TrainingShell theme="assess" active="assess">
        <div className="mx-auto max-w-3xl">
          {/* where this round sits in the run, and a quiet way out that keeps the place */}
          <div className="mb-8 flex items-center gap-6">
            <RoundTrack done={progress ?? set.cases.map(() => false)} current={round - 1} className="flex-1" />
            <Link href={backHref} className="shrink-0 rounded-md text-[13px] font-medium text-enc-ink-3 outline-none hover:text-enc-ink focus-visible:ring-2 focus-visible:ring-amber-300">
              {backLabel}
            </Link>
          </div>
          <p className="font-mono text-[13px] font-semibold tracking-[0.2em] text-amber-400 uppercase">
            Round {round} of {set.cases.length} · {set.title}
          </p>
          <h1 className="mt-2 text-[34px] leading-[1.08] font-extrabold tracking-tight sm:text-[44px]">{c.title}</h1>
          <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-enc-ink-2">{c.blurb}</p>

          <div className="mt-7 overflow-hidden rounded-2xl border border-white/10 bg-enc-scope">
            <div className="flex items-center gap-4 px-5 pt-5">
              <Face c={c} className="h-14 w-14 ring-2 ring-white/10" />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-enc-nibp">{patientLine(c)}</p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-[13px] text-enc-scope-dim">
                  <MapPin className="h-3.5 w-3.5" /> {c.setting}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-[34px] leading-none font-semibold text-amber-300 tabular-nums">{c.minutes}:00</p>
                <p className="mt-1 text-[11px] tracking-[0.12em] text-enc-scope-dim uppercase">on the clock</p>
              </div>
            </div>
            <LazyMonitor rhythm="sinus_tachycardia" rate={112} className="mt-4 h-14 w-full opacity-80" />
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
            <div>
              <p className="text-[12px] font-semibold tracking-[0.14em] text-enc-ink-3 uppercase">The rules</p>
              <ol className="mt-3 space-y-3">
                {steps.map((s, i) => (
                  <li key={s} className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/15 font-mono text-[12px] font-semibold text-enc-ink-2">{i + 1}</span>
                    <p className="text-[14.5px] leading-relaxed text-enc-ink-2">{s}</p>
                  </li>
                ))}
              </ol>
            </div>
            <div className="flex flex-col rounded-2xl border border-amber-400/30 bg-amber-400/[0.07] p-5">
              <p className="flex items-center gap-2 text-[15px] font-bold text-amber-300">
                <AlertTriangle className="h-4 w-4" /> One attempt
              </p>
              <p className="mt-2 text-[14px] leading-relaxed text-enc-ink-2">Once you start, the clock runs and this round counts. There is no second try, and no hints until your scorecard.</p>
              <p className="mt-2 text-[13px] leading-relaxed text-enc-ink-3">If your connection drops, open this page again on the same device and the round carries on. Starting it again anywhere else shows on your scorecard.</p>
              {problem}
              <button type="button" onClick={start} className={`${ASSESS_BUTTON} mt-5 w-full`}>
                <Timer className="h-4 w-4" /> Start the clock
              </button>
            </div>
          </div>
        </div>
      </TrainingShell>
    )
  }

  const bed = NURSING_CASES.findIndex((x) => x.id === c.id) + 1
  return (
    <TrainingShell theme="nursing" active="nursing">
      {back}
      <div className="rounded-[2rem] bg-enc-sheet p-6 text-center shadow-enc-sheet ring-1 ring-enc-line sm:p-10">
        <div className="relative mx-auto w-fit">
          <div className="flex h-32 w-32 items-center justify-center rounded-full bg-teal-50 dark:bg-teal-950/60">
            <Face c={c} className="h-28 w-28 ring-0" />
          </div>
          {bed > 0 && <span className="absolute -top-1 -right-3 rounded-full bg-teal-600 px-2.5 py-1 text-[12px] font-bold text-white shadow-sm">Bed {bed}</span>}
        </div>
        <p className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[13.5px] font-medium text-teal-700 dark:text-teal-400">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" /> {c.setting}
          </span>
          <span className="inline-flex items-center gap-1 text-enc-ink-3">
            <Clock className="h-3.5 w-3.5" /> {c.minutes} min
          </span>
          <span className="text-enc-ink-3">{patientLine(c)}</span>
        </p>
        <h1 className="mt-2 text-[28px] leading-tight font-bold tracking-tight text-balance sm:text-[32px]">{c.title}</h1>
        <p className="mx-auto mt-3 max-w-lg text-[16.5px] leading-relaxed text-enc-ink-2">{c.blurb}</p>

        <div className="mx-auto mt-8 grid max-w-xl gap-2.5 text-left sm:grid-cols-2">
          {SHIFT_STEPS.map((s, i) => (
            <div key={s.title} className="flex items-start gap-3 rounded-2xl bg-teal-50/70 p-3.5 dark:bg-teal-950/40">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-enc-sheet text-teal-700 dark:text-teal-300">
                <s.icon className="h-4 w-4" strokeWidth={2} />
              </span>
              <p className="text-[13.5px] leading-snug text-enc-ink-2">
                <span className="font-semibold text-enc-ink">{s.title}. </span>
                {steps[i] ?? s.text}
              </p>
            </div>
          ))}
        </div>
        {steps[SHIFT_STEPS.length] && <p className="mx-auto mt-4 max-w-md text-[13px] text-enc-ink-3">{steps[SHIFT_STEPS.length]}</p>}

        {problem}
        <button type="button" onClick={start} className={`${NURSE_BUTTON} mt-8 w-full sm:w-auto sm:min-w-64`}>
          <Play className="h-4 w-4 fill-current" strokeWidth={0} /> Go to the bed
        </button>
      </div>
    </TrainingShell>
  )
}
