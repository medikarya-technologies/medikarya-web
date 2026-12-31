import Link from "next/link"
import { redirect } from "next/navigation"
import { auth } from "@clerk/nextjs/server"
import { ArrowLeft, Compass } from "lucide-react"
import { supabaseServer } from "@/lib/supabase/server"
import { isAdmin } from "@/lib/plans/access"
import { formatDateIST } from "@/lib/date-time"
import { heardFromLabel, sourceLabel, tally, HEARD_FROM_SKIPPED } from "@/lib/signup-source"

export const dynamic = "force-dynamic"
export const metadata = { title: "Where students come from" }

// Where student accounts came from (lib/signup-source.ts): what the first visit's link said, and what the students
// told us on the dashboard. Admins and test users are left out. No names or emails here.

const RANGES = [7, 30, 90, 0] as const
const SMALL = "text-[11px] font-bold uppercase tracking-[0.1em] text-slate-500"

interface Row {
  clerk_user_id: string
  created_at: string
  signup_source: string | null
  signup_host: string | null
  signup_tags: Record<string, string> | null
  signup_landing: string | null
  heard_from: string | null
  heard_from_note: string | null
}

async function loadRows(since: string | null): Promise<{ rows: Row[]; error: { code?: string; message: string } | null }> {
  const rows: Row[] = []
  for (let from = 0; from < 50_000; from += 1000) {
    let query = supabaseServer
      .from("user_profiles")
      .select("clerk_user_id, role, created_at, signup_source, signup_host, signup_tags, signup_landing, heard_from, heard_from_note")
      .or("role.is.null,role.neq.admin")
      .like("clerk_user_id", "user_%")
      .order("created_at", { ascending: false })
      .range(from, from + 999)
    if (since) query = query.gte("created_at", since)
    const { data, error } = await query
    if (error) return { rows, error }
    rows.push(...((data ?? []) as Row[]))
    if (!data || data.length < 1000) break
  }
  return { rows, error: null }
}

function Counts({ title, note, items, total }: { title: string; note: string; items: { key: string; label: string; count: number }[]; total: number }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        <p className="text-sm text-slate-500">{note}</p>
      </div>
      {total === 0 ? (
        <p className="mt-4 text-sm text-slate-500">Nothing yet in this period.</p>
      ) : (
        <ol className="mt-5 space-y-3">
          {items.map((c) => (
            <li key={c.key}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium text-slate-800">{c.label}</span>
                <span className="shrink-0 tabular-nums text-slate-600">
                  <strong className="text-slate-900">{c.count}</strong>
                  <span className="ml-2 text-slate-400">{Math.round((c.count / total) * 100)}%</span>
                </span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-sky-500" style={{ width: `${Math.max((c.count / total) * 100, 1.5)}%` }} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export default async function AdminSourcesPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { userId } = await auth()
  if (!(await isAdmin(userId ?? null))) redirect("/")

  const asked = Number((await searchParams).days ?? 30)
  const days = (RANGES as readonly number[]).includes(asked) ? asked : 30
  const since = days ? new Date(Date.now() - days * 86_400_000).toISOString() : null
  const { rows, error } = await loadRows(since)
  const missing = error?.code === "42703"

  const tracked = rows.filter((r) => r.signup_source)
  const answered = rows.filter((r) => r.heard_from && r.heard_from !== HEARD_FROM_SKIPPED)
  const skipped = rows.filter((r) => r.heard_from === HEARD_FROM_SKIPPED).length
  const notes = answered.filter((r) => r.heard_from_note)
  const recent = rows.filter((r) => r.signup_source || r.heard_from).slice(0, 40)

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 sm:py-14">
        <Link href="/admin" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800">
          <ArrowLeft className="h-4 w-4" /> Admin
        </Link>

        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Where students come from</h1>
            <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">
              Two views of the same accounts. <strong>First visit</strong> is what the link said when the browser first
              came to the site (the site that sent it and any utm or ref tags), recorded only for accounts made after this
              went live. <strong>What they told us</strong> is their own answer on the dashboard, which any account can give;
              it is the only way to see WhatsApp forwards and word of mouth, which usually arrive with no referrer.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 shadow-sm">
            <Compass className="h-4 w-4 text-sky-600" /> New accounts
          </div>
        </header>

        <nav aria-label="Period" className="flex flex-wrap items-center gap-2">
          <span className={SMALL}>Accounts made in the last</span>
          {RANGES.map((d) => (
            <Link
              key={d}
              href={`/admin/sources?days=${d}`}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${d === days ? "border-sky-600 bg-sky-600 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}
            >
              {d === 0 ? "All time" : `${d} days`}
            </Link>
          ))}
        </nav>

        {missing ? (
          <p className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
            The columns are not there yet. Run scripts/add_signup_source.sql in the main project&apos;s SQL editor.
          </p>
        ) : error ? (
          <p className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900">Could not load: {error.message}</p>
        ) : (
          <>
            <p className="text-sm text-slate-600">
              {rows.length} student account{rows.length === 1 ? "" : "s"} in this period: {tracked.length} with a first visit
              recorded, {answered.length} answered the question, {skipped} skipped it.
            </p>
            <Counts title="First visit" note={`${tracked.length} accounts`} total={tracked.length} items={tally(tracked, (r) => r.signup_source ?? "", sourceLabel)} />
            <Counts title="What they told us" note={`${answered.length} answers`} total={answered.length} items={tally(answered, (r) => r.heard_from ?? "", heardFromLabel)} />

            {notes.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-lg font-bold text-slate-900">&ldquo;Somewhere else&rdquo;, in their words</h2>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700">
                  {notes.map((r) => <li key={r.clerk_user_id}>{r.heard_from_note}</li>)}
                </ul>
              </section>
            )}

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-bold text-slate-900">Account by account</h2>
              <p className="mt-1 text-sm text-slate-500">Newest first, up to 40, only those with something recorded.</p>
              {recent.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">Nothing yet in this period.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className={SMALL}>
                      <tr>
                        <th className="py-2 pr-4">Joined</th>
                        <th className="py-2 pr-4">First visit</th>
                        <th className="py-2 pr-4">Landed on</th>
                        <th className="py-2">They said</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {recent.map((r) => {
                        const tags = r.signup_tags ? Object.entries(r.signup_tags).map(([k, v]) => `${k}=${v}`).join(", ") : ""
                        return (
                          <tr key={r.clerk_user_id} className="align-top">
                            <td className="whitespace-nowrap py-2 pr-4 tabular-nums">{formatDateIST(r.created_at, { day: "numeric", month: "short" })}</td>
                            <td className="py-2 pr-4">
                              {r.signup_source ? sourceLabel(r.signup_source) : <span className="text-slate-400">Not recorded</span>}
                              {(r.signup_host || tags) && <span className="block text-xs text-slate-400">{[r.signup_host, tags].filter(Boolean).join(" · ")}</span>}
                            </td>
                            <td className="py-2 pr-4 text-slate-500">{r.signup_landing ?? ""}</td>
                            <td className="py-2">
                              {heardFromLabel(r.heard_from)}
                              {r.heard_from_note && <span className="block text-xs text-slate-400">{r.heard_from_note}</span>}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  )
}
