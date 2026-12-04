"use server"

// Admin → Hiring batches: one invite link per hospital or recruiter, and a private page with everyone's results
// (lib/training/batches.ts). Every action checks the caller is an admin.

import { auth } from "@clerk/nextjs/server"
import { revalidatePath } from "next/cache"
import { isAdmin } from "@/lib/plans/access"
import { indiaDay } from "@/lib/plans/limits"
import { checkBatchRequest, type BatchRequest } from "@/lib/training/batches"
import { createBatch, setBatchActive } from "@/lib/training/batch-server"

type Result = { ok: true } | { ok: false; error: string }

async function adminId(): Promise<string> {
  const { userId } = await auth()
  if (!userId || !(await isAdmin(userId))) throw new Error("Admins only")
  return userId
}

const message = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback)

export async function createBatchAction(request: BatchRequest): Promise<Result> {
  try {
    const admin = await adminId()
    const batch = checkBatchRequest(request, indiaDay())
    if (!batch.ok) return batch
    await createBatch(batch, admin)
    revalidatePath("/admin/hiring")
    return { ok: true }
  } catch (error) {
    console.error("Could not make a hiring batch:", error)
    return { ok: false, error: message(error, "Could not make the batch.") }
  }
}

export async function setBatchActiveAction(id: string, active: boolean): Promise<Result> {
  try {
    await adminId()
    await setBatchActive(String(id), !!active)
    revalidatePath("/admin/hiring")
    return { ok: true }
  } catch (error) {
    console.error("Could not switch a hiring batch:", error)
    return { ok: false, error: message(error, "Could not change the batch.") }
  }
}
