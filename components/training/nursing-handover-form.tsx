"use client"

// The end of a nursing case: the nurse's handover to the doctor, in SBAR order, and what they will do and watch next.
// It goes in the same events as the MBBS assessment (lib/simulation/classic-inputs.ts), so the encounter, its saved
// draft and the server's replay need nothing new: the main concern rides as the "primary", the SBAR as the
// "reasoning", and the plan as the "steps". The examiner reads it as a handover (engine/evaluation/handoverJudge.ts).

import { startTransition, useState } from "react"
import { ClipboardList, Eye, Loader2, Send } from "lucide-react"
import { cn } from "@/lib/utils"
import { trackEvent } from "@/lib/clarity"
import { Paper, PaperHeader } from "@/components/cases/encounter-ui"
import type { RankedAssessment } from "@/components/cases/diagnosis-submission"

const PARTS = [
  { key: "Situation", hint: "Who the patient is and what is happening right now.", placeholder: "This is …, in …. She is … and I am worried because …" },
  { key: "Background", hint: "What the doctor needs to know about how this started.", placeholder: "She … (what led up to this)" },
  { key: "Assessment", hint: "Your observations, with numbers, and what you have already done.", placeholder: "Pulse …, BP …, SpO2 …. I have …" },
  { key: "Request", hint: "What you need from the doctor, and by when.", placeholder: "Please come now. Do you want me to …?" },
] as const

type PartKey = (typeof PARTS)[number]["key"]

/** The four parts as one text for the event log (and the saved draft), and back. */
export function joinSbar(parts: Record<PartKey, string>): string {
  return PARTS.map((p) => `${p.key}: ${parts[p.key].trim()}`).join("\n")
}

export function splitSbar(text: string): Record<PartKey, string> {
  const out = { Situation: "", Background: "", Assessment: "", Request: "" } as Record<PartKey, string>
  let current: PartKey | null = null
  for (const line of text.split("\n")) {
    const part = PARTS.find((p) => line.startsWith(`${p.key}:`))
    if (part) {
      current = part.key
      out[current] = line.slice(part.key.length + 1).trimStart()
    } else if (current) {
      out[current] += `\n${line}`
    }
  }
  return out
}

interface Props {
  concern: string
  setConcern: (value: string) => void
  sbar: string
  setSbar: (value: string) => void
  plan: string
  setPlan: (value: string) => void
  isLoading?: boolean
  expired?: boolean
  onSubmit: (assessment: RankedAssessment) => void
}

const fieldClass =
  "w-full rounded-lg border border-enc-line-strong bg-enc-sheet p-3 text-[14px] leading-relaxed text-enc-ink transition outline-none placeholder:text-enc-ink-3 focus:border-brand-400 focus:ring-4 focus:ring-brand-100 disabled:opacity-60"

export function NursingHandoverForm({ concern: savedConcern, setConcern: saveConcern, sbar: savedSbar, setSbar: saveSbar, plan: savedPlan, setPlan: savePlan, isLoading = false, expired = false, onSubmit }: Props) {
  // As in the MBBS form, the text lives here so a keystroke redraws only this form; the saved draft follows.
  const [concern, setConcernHere] = useState(savedConcern)
  const [parts, setParts] = useState(() => splitSbar(savedSbar))
  const [plan, setPlanHere] = useState(savedPlan)

  const setConcern = (v: string) => {
    setConcernHere(v)
    startTransition(() => saveConcern(v))
  }
  const setPart = (key: PartKey, v: string) => {
    const next = { ...parts, [key]: v }
    setParts(next)
    startTransition(() => saveSbar(joinSbar(next)))
  }
  const setPlan = (v: string) => {
    setPlanHere(v)
    startTransition(() => savePlan(v))
  }

  const ready = concern.trim().length > 0
  const submit = () => {
    if (!ready) return
    onSubmit({
      ranked: [concern.trim(), "", ""],
      primary: concern.trim(),
      reasoning: joinSbar(parts),
      steps: plan
        .split(/\n+/)
        .map((s) => s.trim())
        .filter(Boolean),
    })
    trackEvent("Nursing_Handover_Submitted")
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-enc-desk">
      <div className="min-h-0 flex-1 overflow-y-auto" style={{ scrollbarWidth: "thin" }} data-lenis-prevent>
        <div className="mx-auto max-w-[760px] space-y-5 p-5">
          {expired && (
            <div className="rounded-lg border border-enc-warn/30 bg-enc-warn-soft p-3 text-[13px] text-enc-warn">
              <span className="font-semibold">Time is up.</span> Write your handover. It is marked with everything you did.
            </div>
          )}

          <Paper className="overflow-hidden">
            <PaperHeader title="Handover to the doctor" description="The doctor has just walked in. Tell them what they need to know, in this order." />
            <div className="divide-y divide-enc-line">
              <section className="p-4">
                <label htmlFor="nursing-concern" className="mb-1.5 block text-[13px] font-semibold text-enc-ink">
                  Your main concern <span className="font-normal text-enc-ink-3">required</span>
                </label>
                <input
                  id="nursing-concern"
                  value={concern}
                  onChange={(e) => setConcern(e.target.value)}
                  disabled={isLoading}
                  placeholder="In a few words: what is wrong with this patient right now?"
                  className={cn(fieldClass, "h-10 py-0")}
                />
              </section>

              {PARTS.map((p) => (
                <section key={p.key} className="p-4">
                  <div className="mb-1.5 flex items-baseline gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-md bg-enc-fill text-[11px] font-bold text-white">{p.key[0]}</span>
                    <label htmlFor={`sbar-${p.key}`} className="text-[13px] font-semibold text-enc-ink">
                      {p.key}
                    </label>
                    <span className="text-[12px] text-enc-ink-3">{p.hint}</span>
                  </div>
                  <textarea
                    id={`sbar-${p.key}`}
                    value={parts[p.key]}
                    onChange={(e) => setPart(p.key, e.target.value)}
                    disabled={isLoading}
                    placeholder={p.placeholder}
                    className={cn(fieldClass, "min-h-[72px] resize-y")}
                  />
                </section>
              ))}

              <section className="p-4">
                <div className="mb-1.5 flex items-baseline gap-2">
                  <Eye className="h-4 w-4 shrink-0 translate-y-0.5 text-enc-ink-3" />
                  <label htmlFor="nursing-plan" className="text-[13px] font-semibold text-enc-ink">
                    What you will do and watch next
                  </label>
                  <span className="text-[12px] text-enc-ink-3">one per line</span>
                </div>
                <textarea
                  id="nursing-plan"
                  value={plan}
                  onChange={(e) => setPlan(e.target.value)}
                  disabled={isLoading}
                  placeholder={"What you will keep checking, and how often.\nWhat you will do if it gets worse."}
                  className={cn(fieldClass, "min-h-[110px] resize-y font-mono text-[13px]")}
                />
              </section>
            </div>
          </Paper>
        </div>
      </div>

      <div className="shrink-0 border-t border-enc-line-strong bg-enc-sheet shadow-enc-dock">
        <div className="mx-auto flex max-w-[760px] items-center justify-between gap-4 px-5 py-3">
          <p className="flex items-center gap-1.5 text-[12px] leading-snug text-enc-ink-3">
            <ClipboardList className="hidden h-4 w-4 shrink-0 sm:block" />
            Handing over ends the case. You are marked on what you did and when, and on this handover.
          </p>
          <button
            type="button"
            onClick={submit}
            disabled={!ready || isLoading}
            className="flex h-10 shrink-0 items-center gap-2 rounded-lg bg-brand-600 px-5 text-[14px] font-semibold text-white transition-colors outline-none hover:bg-brand-700 focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-enc-line-strong disabled:text-enc-ink-3"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Marking…
              </>
            ) : (
              <>
                <Send className="h-4 w-4" /> Hand over
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
