import Link from "next/link"
import { redirect } from "next/navigation"
import { auth } from "@clerk/nextjs/server"
import { ArrowLeft, Mail, Smartphone, Globe } from "lucide-react"
import { supabaseServer } from "@/lib/supabase/server"
import { isAdmin } from "@/lib/plans/access"
import { formatDateIST } from "@/lib/date-time"
import { isMissingTable } from "@/lib/account/deletion-plan"
import { topicLabel } from "@/lib/support/support-request"
import { StatusButton } from "./status-button"

// Admin, Support. What students wrote through "Help and support" (the website's /support and dashboard Support page,
// and the phone app), open ones first. Each also arrived by email; reply from there, then mark it resolved here.

export const dynamic = "force-dynamic"
export const metadata = { title: "Support" }

type Row = {
  id: number
  created_at: string
  user_id: string | null
  email: string
  name: string | null
  topic: string
  message: string
  source: string
  context: { page?: string; appVersion?: string; platform?: string } | null
  status: string
}

export default async function SupportAdminPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { userId } = await auth()
  if (!(await isAdmin(userId))) redirect("/")
  const show = (await searchParams).show === "resolved" ? "resolved" : "open"

  const [list, openCount] = await Promise.all([
    supabaseServer.from("support_requests").select("*").eq("status", show).order("created_at", { ascending: show === "open" }).limit(200),
    supabaseServer.from("support_requests").select("id", { count: "exact", head: true }).eq("status", "open"),
  ])
  const missing = isMissingTable(list.error)
  const rows = (list.data ?? []) as Row[]

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-4xl px-4 py-10">
        <Link href="/admin" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800">
          <ArrowLeft className="h-4 w-4" /> Admin
        </Link>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">Support</h1>
        <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-slate-600">
          What students wrote from the website and the app. Each one was also emailed to contact@medikarya.in. Reply by email, then mark it resolved.
        </p>

        {missing ? (
          <p className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-[15px] text-amber-950">
            One step first: run <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[13px]">scripts/add_support_requests.sql</code> in the Supabase SQL editor of the{" "}
            <strong>main site&apos;s</strong> project. Until then the support form cannot store anything.
          </p>
        ) : (
          <>
            <div className="mt-6 flex gap-2">
              {(["open", "resolved"] as const).map((s) => (
                <Link
                  key={s}
                  href={s === "open" ? "/admin/support" : "/admin/support?show=resolved"}
                  className={
                    s === show
                      ? "rounded-full bg-slate-900 px-4 py-1.5 text-[13.5px] font-semibold text-white"
                      : "rounded-full border border-slate-200 bg-white px-4 py-1.5 text-[13.5px] font-semibold text-slate-600 hover:text-slate-900"
                  }
                >
                  {s === "open" ? `Open${openCount.count ? ` (${openCount.count})` : ""}` : "Resolved"}
                </Link>
              ))}
            </div>

            {rows.length === 0 ? (
              <p className="mt-6 rounded-xl border border-slate-200 bg-white p-6 text-[15px] text-slate-500">
                {show === "open" ? "Nothing open. Every request has been answered." : "Nothing resolved yet."}
              </p>
            ) : (
              <ul className="mt-6 space-y-4">
                {rows.map((r) => {
                  const subject = encodeURIComponent(`Re: your MediKarya support request (${topicLabel(r.topic)})`)
                  const where = r.source === "app" ? `App${r.context?.appVersion ? ` ${r.context.appVersion}` : ""}` : `Website${r.context?.page ? ` ${r.context.page}` : ""}`
                  return (
                    <li key={r.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold tracking-wide text-sky-700 uppercase">{topicLabel(r.topic)}</p>
                          <p className="mt-1 text-[15px] font-semibold text-slate-900">
                            {r.name ? `${r.name} · ` : ""}
                            <span className="font-normal text-slate-600">{r.email}</span>
                            {!r.user_id && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[12px] font-medium text-slate-500">not signed in</span>}
                          </p>
                          <p className="mt-1 flex items-center gap-1.5 text-[13px] text-slate-500">
                            {r.source === "app" ? <Smartphone className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5" />}
                            {where} · {formatDateIST(r.created_at, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <a
                            href={`mailto:${r.email}?subject=${subject}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Mail className="h-3.5 w-3.5" /> Reply
                          </a>
                          <StatusButton id={r.id} resolved={r.status === "resolved"} />
                        </div>
                      </div>
                      <p className="mt-4 text-[15px] leading-relaxed whitespace-pre-wrap text-slate-800">{r.message}</p>
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </main>
  )
}
