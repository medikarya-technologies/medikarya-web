"use server"

import { auth } from "@clerk/nextjs/server"
import { cleanFeedback } from "@/lib/events/feedback"
import { pilotMembership, savePilotAnswer } from "@/lib/workshops/pilot-survey-server"

/** Saves the signed-in student's pilot survey. The account and the batch come from the session, never the browser. */
export async function sendPilotFeedbackAction(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await auth()
    const member = await pilotMembership(userId)
    if (!member) return { ok: false, error: "This survey is for students on a college pilot. Sign in with the email your college registered." }
    const checked = cleanFeedback(input)
    if (!checked.ok) return { ok: false, error: checked.error.replace("the challenge overall", "MediKarya overall") }
    await savePilotAnswer(member, checked.feedback)
    return { ok: true }
  } catch (error) {
    console.error("Could not save pilot feedback:", error)
    return { ok: false, error: "That did not send. Check your connection and try again." }
  }
}
