"use client"

// The Begin form of the assessment: the name and, if they want, the registration number the scorecard will show.
// Pressing Begin goes to round 1's briefing; the clock only starts on that page.

import { useActionState } from "react"
import { ArrowRight, Loader2 } from "lucide-react"
import { beginAssessment, type BeginState } from "@/app/training/assess/[role]/actions"
import { NAME_MAX, REGISTRATION_MAX } from "@/lib/training/flow"
import type { AssessRole } from "@/lib/training/catalog"
import { ASSESS_BUTTON } from "./training-shell"

const FIELD =
  "mt-1.5 h-12 w-full rounded-lg border border-white/15 bg-enc-desk px-3.5 text-[15.5px] text-enc-ink outline-none placeholder:text-enc-ink-3 focus:border-amber-400/70 focus:ring-2 focus:ring-amber-400/20"

export function BeginForm({ role, name, registration, registrationLabel, button }: { role: AssessRole; name: string; registration: string; registrationLabel: string; button: string }) {
  const [state, action, pending] = useActionState<BeginState, FormData>(beginAssessment, null)
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="role" value={role} />
      <label className="block">
        <span className="text-[13.5px] font-semibold text-enc-ink">Your full name</span>
        <input name="fullName" defaultValue={name} required minLength={2} maxLength={NAME_MAX} autoComplete="name" placeholder="As it should read on your scorecard" className={FIELD} />
      </label>
      <label className="block">
        <span className="text-[13.5px] font-semibold text-enc-ink">
          {registrationLabel} <span className="font-normal text-enc-ink-3">(optional)</span>
        </span>
        <input name="registration" defaultValue={registration} maxLength={REGISTRATION_MAX} autoComplete="off" className={FIELD} />
        <span className="mt-1.5 block text-[12.5px] leading-snug text-enc-ink-3">Shown on the scorecard as you type it. We do not check it.</span>
      </label>
      {state?.error && <p className="rounded-lg bg-enc-crit-soft p-3 text-[13.5px] text-enc-crit">{state.error}</p>}
      <button type="submit" disabled={pending} className={`${ASSESS_BUTTON} w-full`}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {button} {!pending && <ArrowRight className="h-4 w-4" />}
      </button>
    </form>
  )
}
