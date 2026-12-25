import { supabaseServer as db } from "@/lib/supabase/server"
import { studentMessage, type StudentMail } from "@/lib/email/student"
import { mailSession, deliver } from "@/lib/email/zoho"

export const maxDuration = 50

export async function POST(request: Request) {
  const ticket = /^Bearer ([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i.exec(request.headers.get("authorization") ?? "")?.[1]
  if (!ticket) return new Response(null, { status: 401 })
  const { data, error } = await db.from("student_mail_control").update({ ticket: null })
    .eq("id", 1).eq("enabled", true).eq("ticket", ticket).gt("expires_at", new Date().toISOString()).select("id").maybeSingle()
  if (error) return new Response(null, { status: 503 })
  if (!data) return new Response(null, { status: 401 })

  const started = Date.now()
  let accepted = 0
  for (let i = 0; i < 2; i++) {
    // Leave the next email unclaimed if a refresh used most of this run.
    if (Date.now() - started > 15_000) break
    const session = await mailSession()
    // Recheck activity and opt-outs just before claiming each delivery.
    const due = await db.rpc("student_mail_due")
    if (due.error) return new Response(null, { status: 503 })
    const row: StudentMail | undefined = due.data?.[0]
    if (!row) break
    const message = studentMessage(row, process.env.SUPABASE_SECRET_KEY!)
    const { student, campaign, case_id } = row
    const claim = await db.from("student_mail_log").insert({ student, campaign, case_id })
    if (claim.error?.code === "23505") continue
    if (claim.error) return new Response(null, { status: 503 })
    const state = await deliver(session, row.email, message)
    const saved = await db.from("student_mail_log").update({ state }).eq("student", student).eq("campaign", campaign)
    if (saved.error || state !== "accepted") {
      console.error("Student email needs review", campaign, state)
      return new Response(null, { status: 502 })
    }
    accepted++
  }
  return Response.json({ accepted })
}
