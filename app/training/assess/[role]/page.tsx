import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { auth } from "@clerk/nextjs/server"
import { Lock, Trophy } from "lucide-react"
import { ASSESS_BUTTON, TrainingShell } from "@/components/training/training-shell"
import { ROUND, RoundCard, RoundTrack } from "@/components/training/assess-ui"
import { ASSESS_SETS, type AssessRole } from "@/lib/training/catalog"
import { assessCaseIds, trainingAttempts } from "@/lib/training/server"
import { buildReport, reportToken } from "@/lib/training/report"
import { CopyLink } from "@/components/training/copy-link"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Skills assessment" }

type Props = { params: Promise<{ role: string }> }

export default async function AssessSet({ params }: Props) {
  const { role } = await params
  if (role !== "nurse" && role !== "doctor") notFound()
  const set = ASSESS_SETS[role as AssessRole]
  const { userId } = await auth()
  if (!userId) redirect(`/login?redirect_url=/training/assess/${role}`)

  let report = buildReport(set.role, [])
  try {
    report = buildReport(set.role, await trainingAttempts(userId, assessCaseIds(set.role)))
  } catch (error) {
    console.error("Could not read assessment attempts:", error)
  }
  const secret = process.env.SUPABASE_SECRET_KEY
  const reportPath = report.complete && secret ? `/training/report/${reportToken(userId, set.role, secret)}` : null

  return (
    <TrainingShell theme="assess" active="assess">
      <header>
        <p className={ROUND}>Skills assessment · {set.forWhom}</p>
        <h1 className="mt-2 text-[36px] leading-[1.05] font-extrabold tracking-tight sm:text-[48px]">{set.title}</h1>
        <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-enc-ink-2">Play the rounds in any order. Each one runs once: when you finish or the clock runs out, it is locked in.</p>
      </header>

      <RoundTrack done={report.cases.map((c) => c.done)} className="mt-8 max-w-xl" />

      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {report.cases.map((rc, i) => (
          <li key={rc.case.id}>
            <RoundCard c={rc.case} round={i + 1} href={`/training/assess/play/${rc.case.id}`} done={rc.done} score={rc.score} />
          </li>
        ))}
      </ul>

      <div className={`mt-6 flex flex-col gap-5 rounded-2xl border p-6 sm:flex-row sm:items-center ${reportPath ? "border-amber-400/40 bg-amber-400/[0.06]" : "border-dashed border-white/10"}`}>
        <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${reportPath ? "bg-amber-400 text-slate-950" : "bg-white/5 text-enc-ink-3"}`}>
          {reportPath ? <Trophy className="h-6 w-6" /> : <Lock className="h-5 w-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[19px] font-bold">{reportPath ? "Your scorecard is ready" : "Your scorecard"}</h2>
          <p className="mt-1 text-[14px] leading-relaxed text-enc-ink-2">
            {reportPath
              ? "Anyone with the link can read it, so share it only with people you want to see it: a hospital, a recruiter."
              : `It unlocks when both rounds are locked in.`}
          </p>
        </div>
        {reportPath && (
          <div className="flex flex-wrap gap-2">
            <Link href={reportPath} className={ASSESS_BUTTON}>
              Open scorecard
            </Link>
            <CopyLink path={reportPath} />
          </div>
        )}
      </div>
    </TrainingShell>
  )
}
