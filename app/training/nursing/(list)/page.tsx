import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { auth } from "@clerk/nextjs/server"
import { TrainingShell } from "@/components/training/training-shell"
import { BedCard, ShiftSteps } from "@/components/training/nurse-ui"
import { NURSING_CASES, NURSING_CASES_PER_DAY } from "@/lib/training/catalog"
import { nursingCaseIds, trainingAttempts, type TrainingAttempt } from "@/lib/training/server"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Nursing practice" }

export default async function NursingCases() {
  const { userId } = await auth()
  if (!userId) redirect("/login?redirect_url=/training/nursing")

  let attempts: TrainingAttempt[] = []
  try {
    attempts = await trainingAttempts(userId, nursingCaseIds)
  } catch (error) {
    console.error("Could not read nursing attempts:", error)
  }
  const best = (id: string) => {
    const scores = attempts.filter((a) => a.caseId === id && a.score !== null).map((a) => a.score as number)
    return scores.length > 0 ? Math.max(...scores) : null
  }

  return (
    <TrainingShell theme="nursing" active="nursing">
      <header className="max-w-2xl">
        <p className="text-[14px] font-semibold text-teal-700 dark:text-teal-400">Your shift</p>
        <h1 className="mt-1 text-[30px] leading-tight font-bold tracking-tight sm:text-[36px]">{NURSING_CASES.length} patients need you</h1>
        <p className="mt-2 text-[16px] leading-relaxed text-enc-ink-2">You are the nurse on duty, and the doctor is not in the room.</p>
      </header>

      <ShiftSteps className="mt-7" />

      <ul className="mt-8 space-y-4">
        {NURSING_CASES.map((c, i) => (
          <li key={c.id}>
            <BedCard c={c} bed={i + 1} href={`/training/nursing/${c.id}`} best={best(c.id)} />
          </li>
        ))}
      </ul>

      <p className="mt-8 text-center text-[13px] text-enc-ink-3">
        Free while we test it, {NURSING_CASES_PER_DAY} different patients a day. Every step and dose is from current guidelines, named after each case.
      </p>
    </TrainingShell>
  )
}
