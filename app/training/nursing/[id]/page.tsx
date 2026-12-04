import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { auth } from "@clerk/nextjs/server"
import { TrainingPlayer } from "@/components/training/training-player"
import { NURSING_CASES } from "@/lib/training/catalog"

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const c = NURSING_CASES.find((x) => x.id === id)
  return { title: c?.title ?? "Nursing case" }
}

// one line for each step of a shift (Look, Act, Call, Hand over: components/training/nurse-ui.tsx), then how it is marked
const NURSE_STEPS = [
  "Talk to the patient, check them and watch the monitor. Without help they will get worse.",
  "Use Intervene for what is in your role.",
  "Press Call the doctor at the top. Anything marked \"as ordered\" waits for the order.",
  "Open Handover and tell the doctor what is happening, in SBAR order.",
  "You are marked on what you did and when, on staying within your role, and on your handover.",
]

export default async function NursingCasePage({ params }: Props) {
  const { id } = await params
  const c = NURSING_CASES.find((x) => x.id === id)
  if (!c) notFound()
  const { userId } = await auth()
  if (!userId) redirect(`/login?redirect_url=/training/nursing/${id}`)
  return <TrainingPlayer trainingCase={c} backHref="/training/nursing" backLabel="All nursing cases" steps={NURSE_STEPS} />
}
