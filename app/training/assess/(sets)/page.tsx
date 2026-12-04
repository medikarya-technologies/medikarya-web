import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, FileText, Repeat1, ShieldCheck, Timer } from "lucide-react"
import { TrainingShell } from "@/components/training/training-shell"
import { ROUND } from "@/components/training/assess-ui"
import { FaceStack } from "@/components/training/faces"
import { ASSESS_SETS } from "@/lib/training/catalog"

export const metadata: Metadata = { title: "Skills assessment" }

const RULES = [
  { icon: Repeat1, title: "One attempt", text: "Each round runs once. The first try is the one that counts." },
  { icon: Timer, title: "On the clock", text: "The patient gets worse in real time until the right things are done." },
  { icon: FileText, title: "A scorecard", text: "What you did, when, and what you missed, on one link to share." },
]

export default function AssessHome() {
  return (
    <TrainingShell theme="assess" active="assess">
      <header className="max-w-3xl">
        <p className={ROUND}>Skills assessment</p>
        <h1 className="mt-3 text-[38px] leading-[1.02] font-extrabold tracking-tight sm:text-[56px]">
          Two rounds.
          <br />
          One attempt.
          <br />
          <span className="text-amber-400">One scorecard.</span>
        </h1>
        <p className="mt-5 max-w-xl text-[16.5px] leading-relaxed text-enc-ink-2">Show a hospital or a recruiter what you do when a patient gets worse in front of you.</p>
      </header>

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        {Object.values(ASSESS_SETS).map((set) => {
          const minutes = set.cases.reduce((m, c) => m + c.minutes, 0)
          return (
            <Link
              key={set.role}
              href={`/training/assess/${set.role}`}
              className="group flex overflow-hidden rounded-2xl border border-white/10 bg-enc-sheet/70 transition-[border-color,transform] outline-none hover:-translate-y-0.5 hover:border-amber-400/50 focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              {/* an entry ticket: the role on the left, the stub with the rounds and the time on the right */}
              <div className="min-w-0 flex-1 p-6">
                <p className="text-[12.5px] text-enc-ink-3">{set.forWhom}</p>
                <h2 className="mt-1 text-[26px] font-extrabold tracking-tight">{set.title}</h2>
                <FaceStack cases={set.cases} ring="ring-enc-sheet" className="mt-4" />
                <ul className="mt-4 space-y-1.5">
                  {set.cases.map((c, i) => (
                    <li key={c.id} className="flex items-baseline gap-2 text-[14px] text-enc-ink-2">
                      <span className="font-mono text-[11px] font-semibold text-amber-400">R{i + 1}</span>
                      {c.title}
                    </li>
                  ))}
                </ul>
                <span className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-bold text-amber-400">
                  Enter as {set.title.toLowerCase()} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
              <div className="flex w-24 shrink-0 flex-col items-center justify-center gap-4 border-l border-dashed border-white/15 bg-white/[0.02] px-3 text-center sm:w-28">
                <div>
                  <p className="font-mono text-[28px] leading-none font-bold">{set.cases.length}</p>
                  <p className="mt-1 text-[11px] tracking-[0.1em] text-enc-ink-3 uppercase">rounds</p>
                </div>
                <div>
                  <p className="font-mono text-[28px] leading-none font-bold">{minutes}</p>
                  <p className="mt-1 text-[11px] tracking-[0.1em] text-enc-ink-3 uppercase">minutes</p>
                </div>
              </div>
            </Link>
          )
        })}
      </div>

      <ul className="mt-10 grid gap-6 border-t border-white/10 pt-8 sm:grid-cols-3">
        {RULES.map((r) => (
          <li key={r.title}>
            <r.icon className="h-5 w-5 text-amber-400" strokeWidth={2} />
            <h3 className="mt-2.5 text-[15px] font-bold">{r.title}</h3>
            <p className="mt-1 text-[13.5px] leading-relaxed text-enc-ink-3">{r.text}</p>
          </li>
        ))}
      </ul>

      <p className="mt-10 flex gap-2.5 text-[13px] leading-relaxed text-enc-ink-3">
        <ShieldCheck className="h-4 w-4 shrink-0 text-enc-ink-3" />
        The scorecard says it was taken online and unsupervised, so an employer reads it as a picture of how you work under pressure, alongside their own interview.
      </p>
    </TrainingShell>
  )
}
