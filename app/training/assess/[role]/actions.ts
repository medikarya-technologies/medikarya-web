"use server"

import { redirect } from "next/navigation"
import { auth } from "@clerk/nextjs/server"
import { ASSESS_SETS, type AssessRole } from "@/lib/training/catalog"
import { cleanName, cleanRegistration, nextRound, roundPath, setPath } from "@/lib/training/flow"
import { assessCaseIds, saveCandidate, trainingAttempts } from "@/lib/training/server"

export type BeginState = { error: string } | null

/**
 * Begin (or the name changed later): keeps the name for the scorecard and goes on to the next round's briefing. The
 * clock does not start here; it starts on that briefing's own button. If the name cannot be kept (the table is not
 * there yet) the assessment still goes on, and the scorecard uses the account's name.
 */
export async function beginAssessment(_prev: BeginState, form: FormData): Promise<BeginState> {
  const role = form.get("role")
  if (role !== "nurse" && role !== "doctor") return { error: "Choose an assessment first." }
  const { userId } = await auth()
  if (!userId) redirect(`/login?redirect_url=${setPath(role)}`)

  const fullName = cleanName(form.get("fullName"))
  if (!fullName) return { error: "Please write your full name, as it should read on your scorecard." }
  const registration = cleanRegistration(form.get("registration"))
  if (registration === false) return { error: "The registration number can have letters, numbers, spaces, dots, dashes and slashes, up to 40 of them." }

  await saveCandidate(userId, role as AssessRole, { fullName, registration })

  let done = new Set<string>()
  try {
    const attempts = await trainingAttempts(userId, assessCaseIds(role))
    done = new Set(attempts.filter((a) => a.score !== null && !a.provisional).map((a) => a.caseId))
  } catch (error) {
    console.error("Could not read assessment attempts:", error)
  }
  const next = nextRound(role, done)
  redirect(next ? roundPath(next) : setPath(ASSESS_SETS[role].role))
}
