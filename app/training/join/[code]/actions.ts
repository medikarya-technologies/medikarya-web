"use server"

// Joining a hiring batch through its invite (medikarya.in/training/join/<code>). The account is read from the session,
// never from what the browser sends.

import { auth } from "@clerk/nextjs/server"
import { cleanBatchCode } from "@/lib/training/batches"
import { joinBatch, type JoinBatchResult } from "@/lib/training/batch-server"

export async function joinBatchAction(rawCode: string): Promise<JoinBatchResult> {
  try {
    const { userId } = await auth()
    if (!userId) return { ok: false, error: "Sign in first, then tap Join." }
    const code = cleanBatchCode(String(rawCode))
    if (!code) return { ok: false, error: "This invite link does not work. Check the link you were sent." }
    return await joinBatch(code, userId)
  } catch (error) {
    console.error("Could not join a hiring batch:", error)
    return { ok: false, error: "Something went wrong. Please try again in a moment." }
  }
}
