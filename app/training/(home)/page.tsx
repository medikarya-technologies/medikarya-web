import Link from "next/link"
import { ArrowRight, Play, Timer } from "lucide-react"
import { TrainingShell } from "@/components/training/training-shell"
import { FaceStack } from "@/components/training/faces"
import { SHIFT_STEPS } from "@/components/training/nurse-ui"
import { ASSESS_SETS, NURSING_CASES } from "@/lib/training/catalog"

// The training home: two doors, and each already looks like the room behind it (training-shell.tsx): the nursing
// door is the calm teal of the shift, the assessment door is the dark hall with its amber clock.

const assessCases = [...ASSESS_SETS.nurse.cases, ...ASSESS_SETS.doctor.cases]

export default function TrainingHome() {
  return (
    <TrainingShell wide>
      <header className="mx-auto max-w-2xl text-center">
        <p className="text-[13px] font-semibold tracking-[0.12em] text-brand-700 uppercase">MediKarya Training</p>
        <h1 className="mt-3 text-[36px] leading-[1.06] font-extrabold tracking-tight text-balance sm:text-5xl">Real emergencies, practised safely.</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-enc-ink-2">A patient gets worse in front of you, minute by minute. Practise for your shift, or show an employer what you can do.</p>
      </header>

      <div className="mt-12 grid gap-5 lg:grid-cols-2">
        {/* the nursing door */}
        <Link
          href="/training/nursing"
          className="group relative flex flex-col overflow-hidden rounded-[2rem] bg-gradient-to-br from-teal-50 via-white to-emerald-50 p-7 ring-1 ring-teal-100 transition-[box-shadow,transform] outline-none hover:-translate-y-1 hover:shadow-xl hover:shadow-teal-900/5 focus-visible:ring-2 focus-visible:ring-teal-400 sm:p-9 dark:from-teal-950/60 dark:via-enc-sheet dark:to-enc-sheet dark:ring-teal-900"
        >
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-teal-600 px-3 py-1 text-[12px] font-bold text-white">For nurses</span>
            <FaceStack cases={NURSING_CASES} ring="ring-white dark:ring-enc-sheet" />
          </div>
          <h2 className="mt-8 text-[30px] leading-tight font-bold tracking-tight text-teal-950 dark:text-teal-50">Nursing practice</h2>
          <p className="mt-2 text-[16px] leading-relaxed text-teal-900/80 dark:text-teal-100/80">
            {NURSING_CASES.length} patients on your shift, from the labour room and emergency. Play them as often as you like.
          </p>
          <ul className="mt-6 flex flex-wrap gap-2">
            {SHIFT_STEPS.map((s) => (
              <li key={s.title} className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-[13px] font-medium text-teal-900 ring-1 ring-teal-100 dark:bg-teal-950/60 dark:text-teal-100 dark:ring-teal-900">
                <s.icon className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" /> {s.title}
              </li>
            ))}
          </ul>
          <span aria-hidden className="min-h-8 flex-1" />
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-teal-600 px-6 py-3 text-[15px] font-semibold text-white shadow-md shadow-teal-600/20 transition-colors group-hover:bg-teal-700">
            <Play className="h-4 w-4 fill-current" strokeWidth={0} /> Start your shift
          </span>
        </Link>

        {/* the assessment door: the dark hall, so every token inside it takes its dark value */}
        <div className="dark">
          <Link
            href="/training/assess"
            className="group relative flex h-full flex-col overflow-hidden rounded-[2rem] bg-enc-desk p-7 text-enc-ink ring-1 ring-white/10 transition-[box-shadow,transform] outline-none hover:-translate-y-1 hover:shadow-xl hover:shadow-black/20 focus-visible:ring-2 focus-visible:ring-amber-300 sm:p-9"
          >
            <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_80%_at_100%_0%,rgba(251,191,36,0.16),transparent)]" />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:linear-gradient(rgba(255,255,255,1)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,1)_1px,transparent_1px)] [background-size:36px_36px] [mask-image:linear-gradient(to_bottom_left,black,transparent_75%)]"
            />
            <div className="relative flex items-center justify-between">
              <span className="rounded-md bg-amber-400 px-3 py-1 font-mono text-[11px] font-bold tracking-[0.14em] text-slate-950 uppercase">For hiring</span>
              <FaceStack cases={assessCases} ring="ring-enc-desk" />
            </div>
            <h2 className="relative mt-8 text-[30px] leading-tight font-extrabold tracking-tight">Skills assessment</h2>
            <p className="relative mt-2 text-[16px] leading-relaxed text-enc-ink-2">
              For {ASSESS_SETS.nurse.title.toLowerCase()}s and {ASSESS_SETS.doctor.title.toLowerCase()}s. Then a scorecard you can send to a hospital or a recruiter.
            </p>
            <div className="relative mt-6 grid grid-cols-3 divide-x divide-white/10 rounded-xl border border-white/10 bg-white/[0.03] text-center">
              {[
                ["2", "rounds"],
                ["1", "attempt"],
                ["1", "scorecard"],
              ].map(([n, label]) => (
                <div key={label} className="px-2 py-3">
                  <p className="font-mono text-[24px] leading-none font-bold text-amber-400">{n}</p>
                  <p className="mt-1 text-[11px] tracking-[0.1em] text-enc-ink-3 uppercase">{label}</p>
                </div>
              ))}
            </div>
            <span aria-hidden className="min-h-8 flex-1" />
            <span className="relative inline-flex w-fit items-center gap-2 rounded-lg bg-amber-400 px-6 py-3 text-[15px] font-bold text-slate-950 transition-colors group-hover:bg-amber-300">
              <Timer className="h-4 w-4" /> Take the assessment <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        </div>
      </div>
    </TrainingShell>
  )
}
