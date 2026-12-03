import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { MailCheck, MailX } from "lucide-react"
import { isValidUnsubscribe } from "@/lib/email/unsubscribe"
import { isOptedOut, optOut } from "@/lib/email/optout-server"

// medikarya.in/unsubscribe?u=<account>&t=<signature>: the link at the foot of every weekly case email
// (marketing/outreach/weekly-case.mjs). Opening it changes nothing: a button does, because mail scanners open links.
// No sign-in needed; the signature proves the link was made for that account.

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Weekly case email", robots: { index: false, follow: false } }

type Props = { searchParams: Promise<{ u?: string; t?: string; done?: string }> }

async function stopEmails(form: FormData) {
  "use server"
  const u = String(form.get("u") ?? "")
  const t = String(form.get("t") ?? "")
  if (!isValidUnsubscribe(u, t, process.env.SUPABASE_SECRET_KEY)) return
  await optOut(u)
  redirect(`/unsubscribe?u=${encodeURIComponent(u)}&t=${encodeURIComponent(t)}&done=1`)
}

export default async function UnsubscribePage({ searchParams }: Props) {
  const { u, t, done } = await searchParams
  const valid = isValidUnsubscribe(u, t, process.env.SUPABASE_SECRET_KEY)
  const already = valid && (done === "1" || (await isOptedOut(u!).catch(() => false)))

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-xl items-center gap-2 px-4">
          <Link href="/" className="flex items-center gap-2">
            <img src="/medikarya.svg" alt="" className="h-7 w-7" />
            <span className="font-bold text-slate-900">MediKarya</span>
          </Link>
        </div>
      </header>
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          {!valid ? (
            <>
              <MailX className="h-7 w-7 text-slate-400" />
              <h1 className="mt-4 text-xl font-semibold text-slate-900">This link doesn&apos;t look right</h1>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
                It may have been cut short when it was copied. Write to{" "}
                <a className="text-brand-700 underline" href="mailto:privacy@medikarya.in">privacy@medikarya.in</a> from your
                account email and we&apos;ll stop the emails by hand.
              </p>
            </>
          ) : already ? (
            <>
              <MailCheck className="h-7 w-7 text-brand-600" />
              <h1 className="mt-4 text-xl font-semibold text-slate-900">Done. No more weekly case emails.</h1>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
                Your account and your cases are untouched. A new patient is always waiting in the{" "}
                <Link className="text-brand-700 underline" href="/dashboard/cases">case library</Link> when you want one.
              </p>
            </>
          ) : (
            <>
              <MailX className="h-7 w-7 text-slate-500" />
              <h1 className="mt-4 text-xl font-semibold text-slate-900">Stop the weekly patient email?</h1>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
                Once a week we send one patient to practise on. Stop them and you won&apos;t get them again. Your account
                stays as it is.
              </p>
              <form action={stopEmails} className="mt-6">
                <input type="hidden" name="u" value={u} />
                <input type="hidden" name="t" value={t} />
                <button className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">
                  Stop these emails
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </main>
  )
}
