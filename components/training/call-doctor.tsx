"use client"

// The nurse's own button at the bedside: call the doctor. It gives the case's calling treatment (the overlay's
// `nurse_call`, lib/training/overlays.ts), the same event the tray would log, so the marking is unchanged; it only
// puts the one thing a nurse does in every emergency where a nurse would reach for it. On a laptop it sits beside
// Intervene; on a phone it takes the bottom bar's slot that Tests has for a doctor, so the case's title keeps its room.
// Once called it says when, and anything "as ordered" in the tray can be given.

import { Check, PhoneCall } from "lucide-react"
import { formatClock } from "@/lib/simulation/encounter-events"
import { REFUSED_PREFIX } from "@/lib/simulation/live-plan"
import { useClinicalEvents } from "@/components/cases/clinical-event-manager"
import { useToast } from "@/hooks/use-toast"

export function CallDoctorButton({ action, disabled, place }: { action: string; disabled?: boolean; place: "top" | "dock" }) {
  const { events, actions } = useClinicalEvents()
  const { toast } = useToast()
  const called = events.find((e) => e.type === "INTERVENTION_GIVEN" && e.action === action && !e.consequence.startsWith(REFUSED_PREFIX))
  const call = () => {
    const result = actions.giveIntervention(action)
    if (result) toast({ title: "You called the doctor", description: result.consequence, duration: 5000 })
  }

  if (place === "dock") {
    return called ? (
      <span className="flex flex-1 flex-col items-center justify-center gap-0.5 text-teal-700 dark:text-teal-300">
        <Check className="h-[18px] w-[18px]" strokeWidth={3} />
        <span className="text-[10.5px] leading-none font-semibold">Called {formatClock(called.timestamp)}</span>
      </span>
    ) : (
      <button type="button" onClick={call} disabled={disabled} className="flex flex-1 flex-col items-center justify-center gap-0.5 text-teal-700 transition-colors disabled:opacity-40 dark:text-teal-300">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-600 text-white">
          <PhoneCall className="h-3.5 w-3.5" />
        </span>
        <span className="text-[10.5px] leading-none font-semibold">Call doctor</span>
      </button>
    )
  }

  return (
    <div className="hidden md:block">
      {called ? (
        <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-teal-50 px-2.5 text-[12px] font-semibold text-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
          <Check className="h-3.5 w-3.5" strokeWidth={3} /> Doctor called <span className="font-mono font-normal opacity-80">{formatClock(called.timestamp)}</span>
        </span>
      ) : (
        <button
          type="button"
          onClick={call}
          disabled={disabled}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-teal-600 px-3 text-[12px] font-semibold tracking-wide text-white transition-colors outline-none hover:bg-teal-700 focus-visible:ring-2 focus-visible:ring-teal-300 disabled:opacity-50"
        >
          <PhoneCall className="h-3.5 w-3.5" /> Call the doctor
        </button>
      )}
    </div>
  )
}
