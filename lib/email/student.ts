import { unsubscribeToken } from "./unsubscribe"

export type StudentMail = {
  student: string
  email: string
  full_name: string | null
  campaign: string
  case_id: string | null
  title: string | null
  description: string | null
}

const site = "https://www.medikarya.in"
const escapeHtml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")

export function studentMessage(row: StudentMail, secret: string) {
  const welcome = row.campaign === "welcome"
  const reminder = row.campaign === "reminder"
  if (!welcome && (!row.title || !row.case_id)) throw new Error("Missing patient")
  const first = row.full_name?.trim().split(/\s+/)[0]
  const name = first && /^[\p{L}\p{M}'-]{2,40}$/u.test(first) ? first : "there"
  const stop = site + "/unsubscribe?u=" + encodeURIComponent(row.student) + "&amp;t=" + unsubscribeToken(row.student, secret)
  const link = site + "/dashboard/cases" + (welcome ? "" : "/" + encodeURIComponent(row.case_id!))
  const subject = welcome ? "Welcome to MediKarya" :
    (reminder ? "Your first patient is waiting: " : "This week's patient: ") + row.title
  const opening = welcome
    ? "I'm Abhishek. Thanks for joining MediKarya. Pick a patient from the case library and start with the first question you'd ask at the bedside."
    : reminder ? "If you're wondering where to start, try meeting this patient." : "Here's your patient for this week."
  const patient = welcome ? "" : "<p><strong>" + escapeHtml(row.title!) + "</strong><br>" + escapeHtml(row.description ?? "") + "</p>"
  const content = `<div style="font:15px/1.55 Arial,sans-serif;color:#1e293b;max-width:560px">
<p>Hi ${name},</p><p>${opening}</p>${patient}
<p>Take a history, examine the patient and decide which tests you need. After you give your diagnosis and plan, the debrief shows what you caught and what you missed.</p>
<p><a style="display:inline-block;background:#0067c5;color:white;padding:11px 20px;border-radius:8px;text-decoration:none" href="${link}">${welcome ? "Browse the cases" : "Meet the patient"}</a></p>
<p>${welcome ? "If you get stuck, reply to this email.<br><br>" : ""}See you at the bedside,<br>Abhishek<br>MediKarya</p>
<p style="font-size:12px;color:#64748b">You're getting this because you have a MediKarya account. <a href="${stop}">Stop welcome emails, reminders and weekly cases</a></p></div>`
  return { subject: subject.replace(/[\r\n]+/g, " "), content }
}
