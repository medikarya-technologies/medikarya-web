import { formatDateIST } from "@/lib/date-time";
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Download, RotateCcw } from "lucide-react"
import { BUTTON_QUIET, Card, Eyebrow, Score, TrainingShell } from "@/components/training/training-shell"
import { SavePdf } from "@/components/training/scorecard-actions"
import { CopyLink } from "@/components/training/copy-link"
import { ASSESS_SETS } from "@/lib/training/catalog"
import { reportToken } from "@/lib/training/report"
import { STATUS_LABEL, batchSummary, indiaStamp, places, readBatchResultsToken, type BatchRow } from "@/lib/training/batches"
import { batchById, batchResults } from "@/lib/training/batch-server"
import { cn } from "@/lib/utils"

// medikarya.in/training/batch/<token>: a hospital's own page for one hiring batch (Admin → Hiring batches). Everyone
// who joined through its invite, best first, with each round's score and a link to each scorecard; a CSV for its own
// spreadsheet; prints as a list. Anyone with the link can read it, as with a scorecard link, so it is never indexed.

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Candidates' results", robots: { index: false, follow: false } }

type Props = { params: Promise<{ token: string }> }

const longDate = (at: number) => formatDateIST(at, { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })
const shortDate = (iso: string) => formatDateIST(iso, { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })

const STATUS_TONE: Record<BatchRow["status"], string> = {
  finished: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
  in_progress: "bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-300",
  not_started: "bg-enc-console text-enc-ink-3",
}

export default async function BatchResultsPage({ params }: Props) {
  const { token } = await params
  const secret = process.env.SUPABASE_SECRET_KEY
  const id = readBatchResultsToken(token, secret)
  if (!id || !secret) notFound()
  const batch = await batchById(id)
  if (!batch) notFound()

  const rows = await batchResults(batch)
  const set = ASSESS_SETS[batch.role]
  const sum = batchSummary(rows)
  const place = places(rows)
  const scorecard = (userId: string) => `/training/report/${reportToken(userId, batch.role, secret)}`

  return (
    <TrainingShell theme="report" wide tag="Results">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <Eyebrow>Hiring batch · {set.title} assessment</Eyebrow>
          <h1 className="mt-1 text-[30px] leading-tight font-extrabold tracking-tight sm:text-[38px]">{batch.orgName}</h1>
          <p className="mt-1 text-[14px] text-enc-ink-2">
            Rounds: {set.cases.map((c, i) => `${i + 1}. ${c.title}`).join(" · ")}. As of {indiaStamp(new Date().toISOString())} IST.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <a href={`/training/batch/${token}/csv`} className={BUTTON_QUIET} download>
            <Download className="h-4 w-4" /> Download CSV
          </a>
          <SavePdf />
        </div>
      </header>

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ["Joined", `${sum.joined}`],
          ["Finished", `${sum.finished}`],
          ["Part way", `${sum.inProgress}`],
          ["Not started", `${sum.notStarted}`],
          ["Average overall", sum.average === null ? "–" : `${sum.average}`],
        ].map(([label, value]) => (
          <Card key={label} className="px-4 py-3 break-inside-avoid">
            <dt className="text-[12px] font-semibold tracking-[0.06em] text-enc-ink-3 uppercase">{label}</dt>
            <dd className="mt-0.5 font-mono text-[24px] font-semibold tabular-nums">{value}</dd>
          </Card>
        ))}
      </dl>

      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-enc-line bg-enc-sheet px-4 py-3 sm:flex-row sm:items-center print:hidden">
        <p className="min-w-0 flex-1 text-[14px] leading-relaxed text-enc-ink-2">
          {batch.state === "open" ? (
            <>
              Invite for your candidates: <span className="font-mono text-enc-ink">medikarya.in/training/join/{batch.code}</span>, open until{" "}
              {longDate(Date.parse(batch.closesAt) - 1)}.
            </>
          ) : (
            <>The invite is closed, so no one new can join. Candidates who joined can still finish.</>
          )}
        </p>
        {batch.state === "open" && <CopyLink path={`/training/join/${batch.code}`} />}
      </div>

      {rows.length === 0 ? (
        <Card className="mt-6 p-8 text-center text-[15px] text-enc-ink-2">No one has joined yet. Send the invite link to your candidates; they appear here as they join.</Card>
      ) : (
        <Card className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[14px]">
            <thead>
              <tr className="border-b border-enc-line text-[11.5px] font-semibold tracking-[0.06em] text-enc-ink-3 uppercase">
                <th className="py-3 pr-2 pl-4 font-semibold">#</th>
                <th className="px-2 py-3 font-semibold">Candidate</th>
                {set.cases.map((c, i) => (
                  <th key={c.id} className="px-2 py-3 text-right font-semibold" title={c.title}>
                    Round {i + 1}
                  </th>
                ))}
                <th className="px-2 py-3 text-right font-semibold">Overall</th>
                <th className="px-2 py-3 font-semibold">Status</th>
                <th className="py-3 pr-4 pl-2 font-semibold print:hidden">
                  <span className="sr-only">Scorecard</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.userId} className="border-b border-enc-line align-top last:border-0 break-inside-avoid">
                  <td className="py-3 pr-2 pl-4 font-mono text-enc-ink-3 tabular-nums">{place.get(r.userId) ?? ""}</td>
                  <td className="px-2 py-3">
                    <p className="font-semibold text-enc-ink">{r.name}</p>
                    <p className="text-[12.5px] text-enc-ink-3">
                      {[r.registration && `Reg. ${r.registration}`, r.email].filter(Boolean).join(" · ") || "No details given"}
                    </p>
                    {r.restarts ? (
                      <p className="mt-1 inline-flex items-center gap-1 text-[12.5px] font-medium text-amber-800 dark:text-amber-300">
                        <RotateCcw className="h-3 w-3" /> Started a round again {r.restarts === 1 ? "once" : `${r.restarts} times`}
                      </p>
                    ) : null}
                  </td>
                  {r.rounds.map((s, i) => (
                    <td key={i} className="px-2 py-3 text-right text-[15px]">
                      {s === null ? <span className="font-mono text-enc-ink-3">–</span> : <Score value={s} />}
                    </td>
                  ))}
                  <td className="px-2 py-3 text-right text-[17px]">{r.overall === null ? <span className="font-mono text-enc-ink-3">–</span> : <Score value={r.overall} />}</td>
                  <td className="px-2 py-3">
                    <span className={cn("inline-block rounded-full px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap", STATUS_TONE[r.status])}>{STATUS_LABEL[r.status]}</span>
                    <p className="mt-1 text-[12px] whitespace-nowrap text-enc-ink-3">{r.finishedAt ? `on ${shortDate(r.finishedAt)}` : `joined ${shortDate(r.joinedAt)}`}</p>
                  </td>
                  <td className="py-3 pr-4 pl-2 text-right print:hidden">
                    {r.roundsDone > 0 && (
                      <Link href={scorecard(r.userId)} target="_blank" className="text-[13.5px] font-semibold whitespace-nowrap text-brand-700 underline-offset-2 hover:underline dark:text-brand-300">
                        Scorecard
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <p className="mt-6 max-w-3xl text-[12.5px] leading-relaxed text-enc-ink-3">
        Each candidate&apos;s first finished attempt at each round counts; there are no retakes. Taken online and unsupervised, on the candidate&apos;s own device. Names
        and registration numbers are as the candidates typed them and were not checked. Scores show how each patient was looked after in a simulation; use them
        alongside your own interview, not instead of it. Anyone with this page&apos;s link can read it, so keep it within your hiring team.
      </p>
    </TrainingShell>
  )
}
