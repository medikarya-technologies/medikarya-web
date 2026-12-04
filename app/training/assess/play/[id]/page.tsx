import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { auth } from "@clerk/nextjs/server"
import { TrainingPlayer } from "@/components/training/training-player"
import { assessRoleOf, trainingCase } from "@/lib/training/catalog"

type Props = { params: Promise<{ id: string }> }

export const metadata: Metadata = { title: "Skills assessment" }

const STEPS = {
  nurse: [
    "You are the nurse on duty and the doctor is not in the room. The patient will get worse if nothing is done.",
    "Use Intervene for what you would do. Treatments marked \"as ordered\" need the doctor's order: call the doctor first.",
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
  return <TrainingPlayer trainingCase={c} backHref={`/training/assess/${role}`} backLabel="Back to the assessment" steps={STEPS[role]} />
}
