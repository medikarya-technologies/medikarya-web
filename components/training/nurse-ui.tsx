import Link from "next/link"
import { ArrowRight, ClipboardList, Clock, Eye, HandHeart, PhoneCall, Star } from "lucide-react"
import { cn } from "@/lib/utils"
import type { TrainingCase } from "@/lib/training/catalog"
import { Face } from "./faces"

// The nursing side's own pieces. A nurse's day is a shift of beds, so the cases are drawn as the beds on a shift:
// a face, the bed and the ward, what is happening in one line, and one round button. No monitor strip, no
// difficulty dots, no XP: nothing to read but the patient.

/** What every nursing case asks, in four plain words, as the steps of a shift. */
export const SHIFT_STEPS = [
  { icon: Eye, title: "Look", text: "Talk to the patient, check them, watch the monitor." },
  { icon: HandHeart, title: "Act", text: "Do what is in your role, in time." },
  { icon: PhoneCall, title: "Call", text: "Get the doctor at the right moment." },
  { icon: ClipboardList, title: "Hand over", text: "Tell the doctor clearly, in SBAR." },
] as const

export function ShiftSteps({ className }: { className?: string }) {
  return (
    <ol className={cn("grid grid-cols-2 gap-3 sm:grid-cols-4", className)}>
      {SHIFT_STEPS.map((s, i) => (
        <li key={s.title} className="relative flex items-start gap-3 rounded-2xl bg-enc-sheet/70 p-3.5 ring-1 ring-enc-line">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300">
            <s.icon className="h-4 w-4" strokeWidth={2} />
          </span>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold">
              <span className="mr-1 text-teal-600 dark:text-teal-400">{i + 1}.</span>
              {s.title}
            </p>
            <p className="mt-0.5 text-[12.5px] leading-snug text-enc-ink-3">{s.text}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

/** One bed on the shift. The whole card is the way in. */
export function BedCard({ c, bed, href, best }: { c: TrainingCase; bed: number; href: string; best: number | null }) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-3xl bg-enc-sheet p-4 shadow-enc-sheet ring-1 ring-enc-line transition-[box-shadow,transform] outline-none hover:-translate-y-0.5 hover:shadow-enc-lift hover:ring-teal-300 focus-visible:ring-2 focus-visible:ring-teal-400 sm:gap-5 sm:p-5 dark:hover:ring-teal-800"
    >
      <div className="relative shrink-0">
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-teal-50 sm:h-24 sm:w-24 dark:bg-teal-950/60">
          <Face c={c} className="h-16 w-16 ring-0 sm:h-20 sm:w-20" />
        </div>
        <span className="absolute -top-2 -left-2 rounded-full bg-teal-600 px-2 py-0.5 text-[11px] font-bold text-white shadow-sm">Bed {bed}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] font-medium text-teal-700 dark:text-teal-400">
          {c.setting}
          <span className="inline-flex items-center gap-1 text-enc-ink-3">
            <Clock className="h-3 w-3" /> {c.minutes} min
          </span>
        </p>
        <h2 className="mt-1 text-[17px] leading-snug font-semibold sm:text-[18px]">{c.title}</h2>
        <p className="mt-1 line-clamp-2 text-[14px] leading-snug text-enc-ink-2">{c.blurb}</p>
        {best !== null && (
          <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[12px] font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
            <Star className="h-3 w-3 fill-current" /> Your best: {best}
          </p>
        )}
      </div>
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white shadow-md shadow-teal-600/20 transition-colors group-hover:bg-teal-700">
        <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  )
}
