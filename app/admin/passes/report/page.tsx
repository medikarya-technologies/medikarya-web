import { formatDateIST } from "@/lib/date-time";
import Link from "next/link"
import { redirect } from "next/navigation"
import { auth } from "@clerk/nextjs/server"
import { ArrowLeft } from "lucide-react"
import { PrintButton } from "@/components/review/print-button"
import { PRINT_CSS } from "@/components/review/print-css"
import { isAdmin } from "@/lib/plans/access"
import { getPassBatch, type PassBatch } from "@/lib/plans/pass-batches"
import { batchReport } from "@/lib/workshops/server"
import { batchHighlights, type BatchHighlights } from "@/lib/workshops/batch-report"
import { pilotAnswersOf } from "@/lib/workshops/pilot-survey-server"
import { PILOT_RATINGS, summarisePilot, type PilotSummary } from "@/lib/workshops/pilot-survey"
import type { SkillRow } from "@/lib/library/skills"

// Admin → Workshop passes → Report: the end-of-pilot report for a college, the thing our outreach promises ("a
// case-by-case report of where the batch lost marks"). One batch, each student's first attempt at each case while
// the pass ran, no student named. "Print or save as PDF" gives the file to send the college. It shares its look with
// the pilot proposal the college saw before it paid (dark green cover, serif headings), so the two read as one.

export const dynamic = "force-dynamic"
export const metadata = { title: "Pilot report" }

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ""
const longDay = (iso: string) => formatDateIST(iso, { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })
// The pass ends at midnight starting the day after its last day, so the last day is a moment before the end.
const lastDay = (iso: string) => longDay(new Date(Date.parse(iso) - 1).toISOString())
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

// The proposal's palette and serif, so the report matches what the college was sent.
const SERIF = { fontFamily: 'Cambria, Georgia, "Times New Roman", serif' }
const LOW = 60 // below this a bar turns amber: a part of the case worth teaching to

export default async function PilotReportPage({ searchParams }: Props) {
  const { userId } = await auth()
  if (!(await isAdmin(userId))) redirect("/")

  const params = await searchParams
  const batch = one(params.event) ? await getPassBatch(one(params.event)) : null
  const college = one(params.college).trim().slice(0, 120)

  return (
    <main className="min-h-screen bg-[#eef2f0] print:bg-white">
      <style>
        {PRINT_CSS +
          // on paper the sections sit closer, so a short report does not leave the footer alone on a last page
          " .report-page { -webkit-print-color-adjust: exact; print-color-adjust: exact; } @media print { .keep { break-inside: avoid; } .report-page { border-radius: 0 !important; } .report-page .mt-10 { margin-top: 1.4rem !important; } .report-page .pb-10 { padding-bottom: 1.4rem !important; } }"}
      </style>
      <div className="mx-auto max-w-4xl px-4 py-10 print:max-w-none print:px-0 print:py-0">
        <div className="no-print mb-6 flex flex-wrap items-end justify-between gap-3">
          <Link href="/admin/passes" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800">
            <ArrowLeft className="h-4 w-4" /> Workshop passes
          </Link>
          {batch && (
            <form method="get" className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="event" value={batch.name} />
              <label className="text-[13px] font-medium text-slate-600">
                College name on the report
                <input
                  name="college"
                  defaultValue={college}
                  placeholder={batch.name}
                  className="mt-1 block w-72 rounded-lg border border-slate-300 bg-white px-3 py-2 text-[14px]"
                />
              </label>
              <button type="submit" className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-[14px] font-semibold text-slate-800 hover:bg-slate-50">
                Apply
              </button>
              <PrintButton />
            </form>
          )}
          {batch && (
            <p className="w-full text-[13px] text-slate-500">
              Survey for the students (share it on the batch&apos;s group near the end of the pilot; one link for every college):{" "}
              <span className="font-mono text-slate-800">medikarya.in/dashboard/pilot-feedback</span>
            </p>
          )}
        </div>
        {batch ? (
          <Report batch={batch} college={college || batch.name} />
        ) : (
          <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">There is no workshop pass with that name.</p>
        )}
      </div>
    </main>
  )
}

async function Report({ batch, college }: { batch: PassBatch; college: string }) {
  const [{ report, members, signedUp }, answers] = await Promise.all([batchReport(batch), pilotAnswersOf(batch.reason)])
  const survey = summarisePilot(answers)
  const highlights = batchHighlights(report)

  return (
    <article className="report-page print-plain overflow-hidden rounded-2xl bg-white text-[#24312d] shadow-sm">
      {/* cover: the same dark band as the proposal */}
      <header className="relative overflow-hidden bg-[#123a2e] px-7 pb-16 pt-7 text-white sm:px-10">
        <div className="pointer-events-none absolute -right-24 -top-32 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(159,214,189,0.16),rgba(159,214,189,0)_70%)]" />
        <div className="relative flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/medikarya.svg" width={32} height={32} alt="" className="h-8 w-8" />
            </span>
            <span className="text-[19px] font-bold tracking-tight">MediKarya</span>
          </div>
          <p className="text-right text-[12px] leading-snug text-white/70">
            <span className="block text-[11px] font-bold uppercase tracking-[0.16em] text-[#9fd6bd]">Pilot report</span>
            medikarya.in
          </p>
        </div>
        <h1 className="relative mt-9 text-[30px] font-bold leading-[1.12] tracking-tight sm:text-[34px]" style={SERIF}>
          {college}
        </h1>
        <p className="relative mt-2 text-[15px] text-white/80">
          Clinical reasoning pilot, {longDay(batch.startsAt)} to {lastDay(batch.endsAt)}
        </p>
      </header>

      {/* at a glance */}
      <section className="keep relative z-10 mx-5 -mt-10 grid grid-cols-2 overflow-hidden rounded-xl bg-white shadow-[0_6px_20px_rgba(15,31,26,0.10)] sm:mx-8 sm:grid-cols-4">
        <Glance value={members} label="students invited" />
        <Glance value={signedUp} label="signed up" />
        <Glance value={report.students} label="worked at least one case" />
        <Glance value={report.attempts} label={report.attempts === 1 ? "case worked" : "cases worked"} last />
      </section>

      <div className="px-7 pb-10 sm:px-10">
        {report.attempts === 0 || !highlights ? (
          <p className="mt-10 rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
            No finished cases yet from this batch while the pass ran. The report fills in as students finish cases.
          </p>
        ) : (
          <>
            <Highlights h={highlights} students={report.students} attempts={report.attempts} cases={report.cases.length} />

            <section className="keep mt-10">
              <Heading eyebrow="Case by case" title="How the batch did on each case" />
              <div className="mt-4 overflow-hidden rounded-xl border border-[#e3e8e5]">
                <table className="w-full text-[14px]">
                  <thead>
                    <tr className="bg-[#f5f8f6] text-left text-[11px] uppercase tracking-[0.1em] text-[#5d6b66]">
                      <th className="px-4 py-2.5 font-bold">Case</th>
                      <th className="px-3 py-2.5 text-right font-bold">Students</th>
                      <th className="px-3 py-2.5 font-bold">Batch average</th>
                      <th className="px-4 py-2.5 font-bold">Where most marks were lost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.cases.map((c) => (
                      <tr key={c.caseId} className="border-t border-[#e3e8e5] align-top">
                        <td className="px-4 py-3 font-semibold text-[#0f1f1a]">{c.title}</td>
                        <td className="px-3 py-3 text-right tabular-nums text-[#5d6b66]">{c.students}</td>
                        <td className="px-3 py-3">
                          <Bar value={c.average} />
                          {c.students > 1 && (
                            <span className="mt-1 block text-[11.5px] text-[#5d6b66]">
                              range {c.low} to {c.high}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[#24312d]">{c.lostMost}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="keep mt-10 grid gap-5 sm:grid-cols-2">
              <Card>
                <Heading eyebrow="Across all cases" title="Parts of a case" small />
                <div className="mt-4">
                  <Skills skills={report.skills} />
                </div>
              </Card>
              <Card>
                <Heading eyebrow="Across the batch" title="Red flags missed most often" small />
                <div className="mt-4">
                  {report.missed.length === 0 ? (
                    <p className="text-[14px] text-[#5d6b66]">No red flags were missed.</p>
                  ) : (
                    <ul className="space-y-2 text-[14px]">
                      {report.missed.map((g) => (
                        <li key={g.key} className="flex justify-between gap-3 border-b border-[#eef2f0] pb-2 last:border-0">
                          <span className="text-[#0f1f1a]">{g.label}</span>
                          <span className="shrink-0 tabular-nums text-[#5d6b66]">
                            {g.count} of {report.attempts}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Card>
            </section>

            <section className="mt-10">
              <Heading eyebrow="Each case in detail" title="Where the marks went, case by case" />
              <div className="mt-4 space-y-4">
                {report.cases.map((c) => (
                  <div key={c.caseId} className="keep rounded-xl border border-[#e3e8e5] p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-[17px] font-bold text-[#0f1f1a]" style={SERIF}>
                        {c.title}
                      </h3>
                      <span className="rounded-full bg-[#e7f2ec] px-2.5 py-0.5 text-[12.5px] font-semibold text-[#123a2e]">
                        {plural(c.students, "student")} · average {c.average}
                      </span>
                    </div>
                    <div className="mt-4 grid gap-6 sm:grid-cols-2">
                      <Skills skills={c.skills} />
                      <div>
                        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#2f7a5f]">Missed by the batch</p>
                        {c.missed.length === 0 ? (
                          <p className="text-[13.5px] text-[#5d6b66]">No red flags were missed.</p>
                        ) : (
                          <ul className="space-y-1.5 text-[13.5px]">
                            {c.missed.map((g) => (
                              <li key={g.key} className="flex justify-between gap-3">
                                <span className="text-[#0f1f1a]">{g.label}</span>
                                <span className="shrink-0 tabular-nums text-[#5d6b66]">
                                  {g.count} of {c.students}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        <Survey survey={survey} students={report.students} />
      </div>

      <footer className="keep bg-[#123a2e] px-7 py-6 text-[12.5px] leading-relaxed text-white/75 sm:px-10">
        <p>
          How to read this: each student&apos;s first finished attempt at each case during the pilot is counted, so the report shows where the batch
          stood before any retries. Scores are out of 100; the parts of a case are percentages of what each part is marked out of. No student is
          named.
        </p>
        <p className="mt-3 flex flex-wrap justify-between gap-2 text-white">
          <span>
            <b>Abhishek Singh</b>, Founder, MediKarya
          </span>
          <span>abhishek@medikarya.in · +91 97116 38511 · medikarya.in</span>
        </p>
      </footer>
    </article>
  )
}

function Glance({ value, label, last = false }: { value: number; label: string; last?: boolean }) {
  return (
    <div className={`px-5 py-4 ${last ? "" : "border-r border-[#e3e8e5]"} [&:nth-child(2)]:max-sm:border-r-0`}>
      <p className="text-[28px] font-bold leading-none tabular-nums text-[#123a2e]" style={SERIF}>
        {value}
      </p>
      <p className="mt-1.5 text-[12.5px] text-[#5d6b66]">{label}</p>
    </div>
  )
}

function Heading({ eyebrow, title, small = false }: { eyebrow: string; title: string; small?: boolean }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#2f7a5f]">{eyebrow}</p>
      <h2 className={`mt-1 font-bold leading-tight text-[#0f1f1a] ${small ? "text-[17px]" : "text-[21px]"}`} style={SERIF}>
        {title}
      </h2>
    </div>
  )
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-[#e3e8e5] p-5">{children}</div>
}

/** The findings a dean reads first, in plain sentences, every one taken from the numbers below it. */
function Highlights({ h, students, attempts, cases }: { h: BatchHighlights; students: number; attempts: number; cases: number }) {
  const lines: React.ReactNode[] = [
    <>
      <b>{plural(students, "student")}</b> finished <b>{plural(attempts, "case")}</b> between them
      {cases > 1 ? `, across ${cases} different cases` : ""}, with a batch average of <b>{h.average} out of 100</b>.
    </>,
  ]
  if (h.weakest)
    lines.push(
      <>
        The weakest part across the cases was <b>{h.weakest.label.toLowerCase()}</b>, at {h.weakest.average}% of its marks.
      </>
    )
  if (h.hardest)
    lines.push(
      <>
        The hardest case was <b>{h.hardest.title}</b>, averaging {h.hardest.average}.
      </>
    )
  if (h.topMissed)
    lines.push(
      <>
        The red flag missed most often: <b>{h.topMissed.label}</b>, in {h.topMissed.count} of {attempts} attempts.
      </>
    )
  return (
    <section className="keep mt-10 rounded-xl border border-[#ead9bd] bg-[#f7efe2] p-6">
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#a8782e]">What stands out</p>
      <ul className="mt-3 space-y-2.5 text-[15px] leading-relaxed text-[#24312d]">
        {lines.map((l, i) => (
          <li key={i} className="flex gap-2.5">
            <svg viewBox="0 0 24 24" className="mt-1 h-4 w-4 shrink-0 text-[#a8782e]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M5 12.5l4.2 4.2L19 7" />
            </svg>
            <span>{l}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Bar({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <span className="flex items-center gap-2.5">
      <span className="h-2 w-28 overflow-hidden rounded-full bg-[#e3eae6]">
        <span className={`block h-full rounded-full ${v < LOW ? "bg-[#a8782e]" : "bg-[#2f7a5f]"}`} style={{ width: `${v}%` }} />
      </span>
      <span className="w-7 text-right font-semibold tabular-nums text-[#0f1f1a]">{value}</span>
    </span>
  )
}

function Skills({ skills }: { skills: SkillRow[] }) {
  if (skills.length === 0) return <p className="text-[13.5px] text-[#5d6b66]">Not enough detail recorded.</p>
  return (
    <ul className="space-y-2">
      {skills.map((s) => (
        <li key={s.id} className="flex items-center justify-between gap-3 text-[13.5px]">
          <span className="text-[#0f1f1a]">{s.label}</span>
          <Bar value={s.average} />
        </li>
      ))}
    </ul>
  )
}

function Survey({ survey, students }: { survey: PilotSummary; students: number }) {
  return (
    <section className="keep mt-10">
      <Heading eyebrow="What the students said" title="In their own words" />
      {survey.count === 0 ? (
        <p className="mt-4 text-[14px] text-[#5d6b66]">No survey answers yet.</p>
      ) : (
        <>
          <p className="mt-2 text-[14px] text-[#5d6b66]">
            {plural(survey.count, "student")} answered{students ? ` (of ${students} who worked a case)` : ""}. Ratings are out of 5.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {PILOT_RATINGS.map((r) => {
              const v = survey.averages[r.key]
              return v === null ? null : (
                <div key={r.key} className="rounded-xl bg-[#f5f8f6] px-4 py-3">
                  <p className="text-[24px] font-bold leading-none tabular-nums text-[#123a2e]" style={SERIF}>
                    {v.toFixed(1)}
                    <span className="text-[13px] font-normal text-[#5d6b66]"> / 5</span>
                  </p>
                  <p className="mt-1.5 text-[12.5px] leading-snug text-[#5d6b66]">{r.short}</p>
                </div>
              )
            })}
          </div>
          {survey.recommendScore !== null && (
            <p className="mt-3 rounded-xl border border-[#e3e8e5] px-4 py-3 text-[14px] text-[#24312d]">
              <b>Would recommend it to a classmate:</b> {survey.recommendHigh} of {survey.recommendCount} gave 9 or 10, an average of{" "}
              <b>{survey.recommendAverage?.toFixed(1)} out of 10</b>.
            </p>
          )}
          {(survey.liked.length > 0 || survey.improve.length > 0) && (
            <div className="mt-5 grid gap-6 sm:grid-cols-2">
              <Quotes title="What helped most" quotes={survey.liked} />
              <Quotes title="What to improve" quotes={survey.improve} />
            </div>
          )}
        </>
      )}
    </section>
  )
}

function Quotes({ title, quotes }: { title: string; quotes: string[] }) {
  if (quotes.length === 0) return <div />
  return (
    <div>
      <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#2f7a5f]">{title}</p>
      <ul className="space-y-2.5">
        {quotes.map((t, i) => (
          <li key={i} className="border-l-2 border-[#9fd6bd] pl-3 text-[14px] italic leading-relaxed text-[#24312d]" style={SERIF}>
            &ldquo;{t}&rdquo;
          </li>
        ))}
      </ul>
    </div>
  )
}
