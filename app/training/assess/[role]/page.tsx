import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { auth } from "@clerk/nextjs/server"
import { ArrowRight, Pencil, ShieldCheck, Timer, Trophy } from "lucide-react"
import { ASSESS_BUTTON, TrainingShell } from "@/components/training/training-shell"
import { ROUND, RoundCard, RoundTrack } from "@/components/training/assess-ui"
import { BeginForm } from "@/components/training/begin-form"
import { Face } from "@/components/training/faces"
import { ASSESS_SETS, type AssessRole } from "@/lib/training/catalog"
import { accountName, assessCaseIds, readCandidate, trainingAttempts } from "@/lib/training/server"
import { buildReport } from "@/lib/training/report"
import { nextRound, roundPath, scorecardPath } from "@/lib/training/flow"
import { batchesOf } from "@/lib/training/batch-server"

// One assessment from start to finish, as a run (lib/training/flow.ts): Begin with the name for the scorecard, then
// round 1, round 2 and the scorecard, each leading straight to the next. This page is the way in, and the way back in
// for someone who left part way: it always points at the one next step. Once every round is done it goes on to the
// scorecard.

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Skills assessment" }

const REGISTRATION: Record<AssessRole, string> = {
  nurse: "Nursing council registration number",
  doctor: "Medical council registration number",
}

type Props = { params: Promise<{ role: string }>; searchParams: Promise<{ edit?: string }> }

export default async function AssessSet({ params, searchParams }: Props) {
  const { role } = await params
  if (role !== "nurse" && role !== "doctor") notFound()
  const set = ASSESS_SETS[role as AssessRole]
  const { userId } = await auth()
  if (!userId) redirect(`/login?redirect_url=/training/assess/${role}`)

  const [attempts, who, ownName, forOrgs] = await Promise.all([
    trainingAttempts(userId, assessCaseIds(set.role)).catch((error) => {
      console.error("Could not read assessment attempts:", error)
      return []
    }),
    readCandidate(userId, set.role),
    accountName(userId),
    // the hospitals this candidate joined through an invite (lib/training/batches.ts); none until that SQL is run
    batchesOf(userId, set.role).catch(() => [] as string[]),
  ])
  const report = buildReport(set.role, attempts)
  if (report.complete) redirect(scorecardPath(set.role))

  const done = new Set(report.cases.filter((c) => c.done).map((c) => c.case.id))
  const next = nextRound(set.role, done)!
  const nextIndex = set.cases.findIndex((c) => c.id === next.id)
  const minutes = set.cases.reduce((m, c) => m + c.minutes, 0)
  const editing = (await searchParams).edit === "1"
  // the Begin form: before the first round, or when the name is being changed; never when the name cannot be kept
  const asking = who.available && (editing || (!who.candidate && done.size === 0))

  if (asking) {
    return (
      <TrainingShell theme="assess" active="assess">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-start">
          <div>
            <p className={ROUND}>Skills assessment · {forOrgs.length ? `For ${forOrgs.join(", ")}` : set.forWhom}</p>
            <h1 className="mt-3 text-[36px] leading-[1.04] font-extrabold tracking-tight sm:text-[52px]">
              {editing ? "Your name on the scorecard" : <>Get your {set.title.toLowerCase()} assessment</>}
            </h1>
            <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-enc-ink-2">
              {set.cases.length} live emergencies, one after the other, then your scorecard. About {minutes} minutes in all, so pick a quiet hour with a steady connection.
            </p>

            <ol className="mt-8 max-w-xl space-y-2.5">
              {set.cases.map((c, i) => (
                <li key={c.id} className="flex items-center gap-4 rounded-xl border border-white/10 bg-enc-sheet/60 p-3.5">
                  <span className="w-8 shrink-0 font-mono text-[12px] font-semibold tracking-[0.18em] whitespace-nowrap text-amber-400 uppercase sm:w-20">
                    <span className="sm:hidden">R{i + 1}</span>
                    <span className="hidden sm:inline">Round {i + 1}</span>
                  </span>
                  <Face c={c} className="h-10 w-10 ring-2 ring-white/10" />
                  <span className="min-w-0 flex-1 text-[15px] font-semibold">{c.title}</span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[13px] text-enc-ink-2 tabular-nums">
                    <Timer className="h-3.5 w-3.5 text-amber-400" /> {c.minutes}:00
                  </span>
                </li>
              ))}
              <li className="flex items-center gap-4 rounded-xl border border-dashed border-amber-400/30 p-3.5">
                <span className="w-8 shrink-0 font-mono text-[12px] font-semibold tracking-[0.18em] text-amber-400 uppercase sm:w-20">Then</span>
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-400 text-amber-950">
                  <Trophy className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1 text-[15px] font-semibold">Your scorecard, with a link to share</span>
              </li>
            </ol>

            <p className="mt-6 flex max-w-xl gap-2.5 text-[13px] leading-relaxed text-enc-ink-3">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              Each round runs once, in order. If you leave a round and start it again, your scorecard says so.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-enc-sheet/80 p-6 shadow-2xl shadow-black/20 sm:p-7">
            <p className="text-[18px] font-bold">{editing ? "Change your details" : "Before you begin"}</p>
            <p className="mt-1 mb-5 text-[14px] leading-relaxed text-enc-ink-2">
              {editing ? "Rounds you have done stay as they are." : "The clock does not start yet: round 1 has its own Start button."}
            </p>
            <BeginForm
              role={set.role}
              name={who.candidate?.fullName ?? ownName ?? ""}
              registration={who.candidate?.registration ?? ""}
              registrationLabel={REGISTRATION[set.role]}
              button={editing ? "Save and go on" : "Begin the assessment"}
            />
          </div>
        </div>
      </TrainingShell>
    )
  }

  const name = who.candidate?.fullName ?? ownName
  return (
    <TrainingShell theme="assess" active="assess">
      <header>
        <p className={ROUND}>
          Skills assessment · {set.title}
          {forOrgs.length ? ` · for ${forOrgs.join(", ")}` : ""}
        </p>
        <h1 className="mt-2 text-[34px] leading-[1.05] font-extrabold tracking-tight sm:text-[46px]">{done.size === 0 ? "Ready for round 1" : `Round ${nextIndex + 1} is next`}</h1>
        {name && (
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-enc-ink-2">
            <span>
              On the scorecard as <span className="font-semibold text-enc-ink">{name}</span>
              {who.candidate?.registration ? <span className="text-enc-ink-3"> · {who.candidate.registration}</span> : null}
            </span>
            {who.available && (
              <Link href="?edit=1" className="inline-flex items-center gap-1 rounded text-[13.5px] font-medium text-amber-400 outline-none hover:text-amber-300 focus-visible:ring-2 focus-visible:ring-amber-300">
                <Pencil className="h-3.5 w-3.5" /> Change
              </Link>
            )}
          </p>
        )}
      </header>

      <RoundTrack done={report.cases.map((c) => c.done)} current={nextIndex} className="mt-8 max-w-xl" />

      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {report.cases.map((rc, i) => (
          <li key={rc.case.id}>
            <RoundCard c={rc.case} round={i + 1} href={roundPath(rc.case)} state={rc.done ? "done" : i === nextIndex ? "next" : "later"} />
          </li>
        ))}
      </ul>

      <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <Link href={roundPath(next)} className={ASSESS_BUTTON}>
          {done.size === 0 ? "Start with round 1" : `Go to round ${nextIndex + 1}`} <ArrowRight className="h-4 w-4" />
        </Link>
        <p className="text-[13.5px] text-enc-ink-3">Your scorecard opens after the last round.</p>
      </div>
    </TrainingShell>
  )
}
