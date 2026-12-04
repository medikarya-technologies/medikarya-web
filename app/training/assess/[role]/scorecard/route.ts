import { NextResponse } from "next/server"
import { auth } from "@clerk/nextjs/server"
import { buildReport, reportToken } from "@/lib/training/report"
import { assessCaseIds, trainingAttempts } from "@/lib/training/server"
import { setPath } from "@/lib/training/flow"

// The end of the run: the last round's "See your scorecard" comes here, and this sends the candidate on to their
// scorecard's own link (signed here, where the key is), so what they see is exactly what they will share.

export const dynamic = "force-dynamic"

export async function GET(request: Request, { params }: { params: Promise<{ role: string }> }) {
  const { role } = await params
  if (role !== "nurse" && role !== "doctor") return NextResponse.redirect(new URL("/training/assess", request.url))
  const back = NextResponse.redirect(new URL(setPath(role), request.url))
  const { userId } = await auth()
  const secret = process.env.SUPABASE_SECRET_KEY
  if (!userId) return back
  // without the key no link can be signed; the set page would only send the candidate back here
  if (!secret) return NextResponse.redirect(new URL("/training/assess", request.url))
  try {
    const report = buildReport(role, await trainingAttempts(userId, assessCaseIds(role)))
    if (!report.complete) return back
    return NextResponse.redirect(new URL(`/training/report/${reportToken(userId, role, secret)}`, request.url))
  } catch (error) {
    console.error("Could not open the scorecard:", error)
    return back
  }
}
