"use client"

// The debrief of a nursing case (lib/scoring/nursing.ts): one score from three parts, then what was done in time, what
// was given before the doctor was told, the handover point by point beside a model one, and the key points with the
// guideline each comes from. Plainer than the MBBS debrief: one page, no quiz.

import Link from "next/link"
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Clock, Lock, RotateCcw, Trophy, X } from "lucide-react"
import { afterRound } from "@/lib/training/flow"
import { cn } from "@/lib/utils"
import { Paper, PaperHeader } from "@/components/cases/encounter-ui"
import { splitSbar } from "./nursing-handover-form"

type Item = { id: string; label: string; status: string; at_minutes: number | null; within_minutes?: number }

const STATUS: Record<string, { text: string; tone: string }> = {
  on_time: { text: "In time", tone: "text-enc-ok" },
  late: { text: "Late", tone: "text-enc-warn" },
  missed: { text: "Not done", tone: "text-enc-crit" },
  not_needed: { text: "Not needed", tone: "text-enc-ink-3" },
  not_due: { text: "Not due yet", tone: "text-enc-ink-3" },
}

const min = (m: number | null | undefined) => (m === null || m === undefined ? "" : `${m % 1 === 0 ? m : m.toFixed(1)} min`)

function Part({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="flex-1 px-4 py-3">
      <p className="text-[12px] text-enc-ink-2">{label}</p>
      <p className="font-mono text-[22px] leading-tight font-medium tabular-nums text-enc-ink">{value}</p>
      <p className="mt-0.5 text-[12px] text-enc-ink-3">{hint}</p>
    </div>
  )
}

export function NursingDebrief({ feedback, onExit, onReset, exitLabel = "Back to nursing cases" }: { feedback: any; onExit: () => void; onReset: () => void; exitLabel?: string }) {
  const n = feedback?.nursing
  const debrief = feedback?.debrief ?? {}
  const model = debrief.training_debrief?.modelHandover
  const keyPoints: Array<{ text: string; source: string }> = debrief.training_debrief?.keyPoints ?? []
  const items: Item[] = n?.bedside?.items ?? []
  const harmful: Array<{ label: string; at_minutes: number; why?: string }> = n?.bedside?.harmful ?? []
  const scope: Array<{ label: string; at_minutes: number; doctor_called_at: number | null }> = n?.scope ?? []
  const points: Array<{ id: string; lookingFor: string; met: boolean | null }> = n?.handover?.points ?? []
  const written = n?.written
  const yours = written ? splitSbar(written.sbar ?? "") : null
  const outcome = n?.bedside?.outcome

  return (
    <div className="min-h-screen bg-enc-desk font-sans text-enc-ink">
      <div className="mx-auto max-w-[820px] space-y-5 px-4 py-6 sm:px-5 sm:py-10">
        <button type="button" onClick={onExit} className="flex items-center gap-1.5 text-[13px] text-enc-ink-2 hover:text-enc-ink">
          <ArrowLeft className="h-4 w-4" /> {exitLabel}
        </button>

        <div>
          <p className="text-[12px] font-semibold tracking-wide text-enc-ink-3 uppercase">Nursing debrief</p>
          <h1 className="mt-1 text-[24px] leading-tight font-semibold">{debrief.title || feedback?.caseTitle || "Your result"}</h1>
        </div>

        {feedback?.provisional && (
          <div className="flex gap-2 rounded-lg border border-enc-warn/30 bg-enc-warn-soft p-3 text-[13px] text-enc-warn">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>We could not mark your handover just now, so this result is not saved. Try the case again in a little while.</span>
          </div>
        )}

        <Paper className="overflow-hidden">
          <div className="flex flex-col divide-y divide-enc-line sm:flex-row sm:divide-x sm:divide-y-0">
            <div className="px-4 py-3 sm:w-40">
              <p className="text-[12px] text-enc-ink-2">Your score</p>
              <p className="font-mono text-[34px] leading-tight font-semibold tabular-nums">{feedback?.provisional ? "–" : feedback?.score}</p>
              <p className="text-[12px] text-enc-ink-3">out of 100</p>
            </div>
            <Part label="Acting in time" value={`${n?.bedside?.score ?? 0}`} hint="half the score" />
            <Part label="Handover" value={`${n?.handover?.percent ?? 0}%`} hint="half the score" />
            <Part label="Within your role" value={scope.length === 0 ? "Yes" : `${scope.length} step${scope.length === 1 ? "" : "s"}`} hint={scope.length === 0 ? "nothing given before an order" : "given before an order"} />
          </div>
          {outcome && (
            <p className={cn("border-t border-enc-line px-4 py-2.5 text-[13px]", outcome.stabilised ? "text-enc-ok" : outcome.worst_stage ? "text-enc-crit" : "text-enc-warn")}>
              {outcome.stabilised
                ? "The patient was stabilised."
                : outcome.worst_stage
                  ? `The patient was not stabilised: it reached "${outcome.worst_stage}".`
                  : "The patient had not settled yet when you handed over. Give treatments time to work and recheck before you hand over."}
            </p>
          )}
        </Paper>

        <Paper className="overflow-hidden">
          <PaperHeader title="What had to happen, and when" description="The steps this patient needed, and when you did them." />
          <ul className="divide-y divide-enc-line">
            {items.map((i) => {
              const s = STATUS[i.status] ?? { text: i.status, tone: "text-enc-ink-2" }
              return (
                <li key={i.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[14px]">
                  <span>{i.label}</span>
                  <span className="flex shrink-0 items-center gap-2 text-[12px]">
                    {i.at_minutes !== null && <span className="text-enc-ink-3">{min(i.at_minutes)}</span>}
                    {i.within_minutes !== undefined && i.status !== "on_time" && <span className="text-enc-ink-3">needed by {min(i.within_minutes)}</span>}
                    <span className={cn("font-semibold", s.tone)}>{s.text}</span>
                  </span>
                </li>
              )
            })}
          </ul>
          {harmful.length > 0 && (
            <div className="border-t border-enc-line bg-enc-crit-soft px-4 py-3 text-[13px] text-enc-crit">
              <p className="font-semibold">Given, and it can harm this patient</p>
              <ul className="mt-1 space-y-1">
                {harmful.map((h) => (
                  <li key={h.label}>
                    {h.label} at {min(h.at_minutes)}
                    {h.why ? `: ${h.why}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Paper>

        {scope.length > 0 && (
          <Paper className="overflow-hidden">
            <PaperHeader title="Given before the doctor ordered it" description="These need a doctor's order. Call first, then give what is ordered." />
            <ul className="divide-y divide-enc-line">
              {scope.map((s) => (
                <li key={s.label} className="flex items-start gap-2 px-4 py-2.5 text-[14px]">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-enc-warn" />
                  <span>
                    {s.label} at {min(s.at_minutes)}.{" "}
                    <span className="text-enc-ink-2">{s.doctor_called_at === null ? "You did not call the doctor." : `You called the doctor at ${min(s.doctor_called_at)}.`}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Paper>
        )}

        <Paper className="overflow-hidden">
          <PaperHeader title="Your handover" description="What a good handover to the doctor says, point by point." />
          <ul className="divide-y divide-enc-line">
            {points.map((p) => (
              <li key={p.id} className="flex items-start gap-2 px-4 py-2.5 text-[14px]">
                {p.met ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-enc-ok" /> : <X className="mt-0.5 h-4 w-4 shrink-0 text-enc-crit" />}
                <span className={cn(!p.met && "text-enc-ink-2")}>{p.lookingFor}</span>
              </li>
            ))}
          </ul>
          <div className="grid gap-0 border-t border-enc-line sm:grid-cols-2 sm:divide-x sm:divide-enc-line">
            <div className="p-4">
              <p className="mb-2 text-[12px] font-semibold tracking-wide text-enc-ink-3 uppercase">What you said</p>
              {written?.concern && <p className="mb-2 text-[14px] font-medium">{written.concern}</p>}
              {yours &&
                (["Situation", "Background", "Assessment", "Request"] as const).map((k) =>
                  yours[k].trim() ? (
                    <p key={k} className="mb-1.5 text-[13px] leading-relaxed whitespace-pre-line">
                      <span className="font-semibold">{k[0]}:</span> {yours[k].trim()}
                    </p>
                  ) : null
                )}
              {(written?.plan ?? []).length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-[13px] text-enc-ink-2">
                  {written.plan.map((s: string, i: number) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              )}
            </div>
            {model && (
              <div className="border-t border-enc-line p-4 sm:border-t-0">
                <p className="mb-2 text-[12px] font-semibold tracking-wide text-enc-ink-3 uppercase">A handover that covers it</p>
                {(["s", "b", "a", "r"] as const).map((k) => (
                  <p key={k} className="mb-1.5 text-[13px] leading-relaxed">
                    <span className="font-semibold">{k.toUpperCase()}:</span> {model[k]}
                  </p>
                ))}
              </div>
            )}
          </div>
        </Paper>

        {keyPoints.length > 0 && (
          <Paper className="overflow-hidden">
            <PaperHeader title="Key points for nurses" description="Each comes from the guideline named under it." />
            <ul className="divide-y divide-enc-line">
              {keyPoints.map((k) => (
                <li key={k.text} className="px-4 py-3 text-[14px] leading-relaxed">
                  {k.text}
                  <span className="mt-0.5 block text-[12px] text-enc-ink-3">{k.source}</span>
                </li>
              ))}
            </ul>
          </Paper>
        )}

        <div className="flex flex-wrap gap-3 pb-6">
          <button type="button" onClick={onReset} className="flex h-10 items-center gap-2 rounded-lg border border-enc-line-strong bg-enc-sheet px-4 text-[14px] font-semibold hover:bg-enc-console">
            <RotateCcw className="h-4 w-4" /> Try this case again
          </button>
          <button type="button" onClick={onExit} className="flex h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-[14px] font-semibold text-white hover:bg-brand-700">
            {exitLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

/** The end of an assessment round: no debrief, no score, until the scorecard. Drawn in the assessment's dark hall. */
/**
 * An assessment round is over: its result waits for the scorecard. The run goes straight on (lib/training/flow.ts):
 * to the next round's briefing, or after the last round to the scorecard.
 */
export function AssessmentCaseDone({ caseId, feedback, onExit, onRetry }: { caseId: string; feedback: any; onExit: () => void; onRetry: () => void }) {
  const provisional = !!feedback?.provisional
  const next = afterRound(caseId)
  return (
    <div className="dark">
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-enc-desk px-4 font-sans text-enc-ink">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_60%_at_50%_30%,rgba(251,191,36,0.12),transparent)]" />
        <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-enc-sheet/80 p-7 text-center">
          {provisional ? (
            <>
              <AlertTriangle className="mx-auto h-9 w-9 text-amber-400" />
              <h1 className="mt-3 text-[21px] font-bold">We could not mark this round just now</h1>
              <p className="mt-2 text-[14px] leading-relaxed text-enc-ink-2">Nothing was saved, so it does not count yet. Take this round again in a little while.</p>
              <button type="button" onClick={onRetry} className="mt-6 h-11 w-full rounded-lg bg-amber-400 text-[14.5px] font-bold text-amber-950 hover:bg-amber-300">
                Take it again
              </button>
              <button type="button" onClick={onExit} className="mt-3 h-11 w-full rounded-lg border border-white/15 text-[14.5px] font-bold text-enc-ink-2 hover:bg-white/5">
                Leave for now
              </button>
            </>
          ) : (
            <>
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-400 text-amber-950">
                {next?.last ? <Trophy className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
              </span>
              <p className="mt-4 font-mono text-[12px] font-semibold tracking-[0.2em] text-amber-400 uppercase">Round complete</p>
              <h1 className="mt-1.5 text-[24px] font-extrabold tracking-tight">{next?.last ? "That was the last round" : "Locked in"}</h1>
              <p className="mt-2 text-[14px] leading-relaxed text-enc-ink-2">
                {next?.last
                  ? "Your scorecard is ready: every round, what went well, and what to work on."
                  : "Your result is kept for your scorecard. Take a breath: the next round's clock starts only when you press its Start button."}
              </p>
              {next ? (
                <Link href={next.href} className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-amber-400 text-[15px] font-bold text-amber-950 hover:bg-amber-300">
                  {next.label} <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <button type="button" onClick={onExit} className="mt-6 h-12 w-full rounded-lg bg-amber-400 text-[15px] font-bold text-amber-950 hover:bg-amber-300">
                  Back to the assessment
                </button>
              )}
              {next && !next.last && (
                <button type="button" onClick={onExit} className="mt-3 text-[13px] font-medium text-enc-ink-3 hover:text-enc-ink">
                  Leave and come back later
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
