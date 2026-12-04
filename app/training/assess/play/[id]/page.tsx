import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { auth } from "@clerk/nextjs/server"
import { TrainingPlayer } from "@/components/training/training-player"
import { ASSESS_SETS, assessRoleOf, trainingCase } from "@/lib/training/catalog"
import { gateRound } from "@/lib/training/flow"
import { assessCaseIds, readCandidate, trainingAttempts } from "@/lib/training/server"

export const dynamic = "force-dynamic"

type Props = { params: Promise<{ id: string }> }

export const metadata: Metadata = { title: "Skills assessment" }

const STEPS = {
  nurse: [
    "You are the nurse on duty and the doctor is not in the room. The patient will get worse if nothing is done.",
    "Use Intervene for what you would do. Treatments marked \"as ordered\" need the doctor's order: press Call the doctor first.",
    "End with your handover to the doctor. This case runs once and counts as soon as you hand over or the time runs out.",
  ],
  doctor: [
    "You are the doctor on duty. Take the history, examine, order what you need, and treat. The patient will get worse if nothing is done.",
    "Use Intervene for treatments, in the order and at the time you would give them.",
    "End with your assessment and plan. This case runs once and counts as soon as you submit or the time runs out.",
  ],
}

export default async function AssessCasePage({ params }: Props) {
  const { id } = await params
  const c = trainingCase(id)
  const role = assessRoleOf(id)
  if (!c || !role) notFound()
  const { userId } = await auth()
  if (!userId) redirect(`/login?redirect_url=/training/assess/play/${id}`)

  // the rounds run in order (lib/training/flow.ts): this page opens only the next one
  const [attempts, who] = await Promise.all([
    trainingAttempts(userId, assessCaseIds(role)).catch((error) => {
      console.error("Could not read assessment attempts:", error)
      return null
    }),
    readCandidate(userId, role),
  ])
  const done = new Set((attempts ?? []).filter((a) => a.score !== null && !a.provisional).map((a) => a.caseId))
  if (attempts) {
    const gate = gateRound(role, id, done, !!who.candidate || !who.available)
    if ("redirect" in gate) redirect(gate.redirect)
  }
  const progress = ASSESS_SETS[role].cases.map((x) => done.has(x.id))
  return <TrainingPlayer trainingCase={c} backHref={`/training/assess/${role}`} backLabel="Leave for now" steps={STEPS[role]} progress={progress} />
}
