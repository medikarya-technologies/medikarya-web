import Link from "next/link"
import { redirect } from "next/navigation"
import { auth } from "@clerk/nextjs/server"
import { ArrowLeft } from "lucide-react"
import { PrintButton } from "@/components/review/print-button"
import { PRINT_CSS } from "@/components/review/print-css"
import { isAdmin } from "@/lib/plans/access"
import { getPassBatch, type PassBatch } from "@/lib/plans/pass-batches"
import { batchReport } from "@/lib/workshops/server"
import { pilotAnswersOf } from "@/lib/workshops/pilot-survey-server"
import { PILOT_RATINGS, summarisePilot, type PilotSummary } from "@/lib/workshops/pilot-survey"
import type { SkillRow } from "@/lib/library/skills"

// Admin → Workshop passes → Report: the end-of-pilot report for a college, the thing our outreach promises ("a
// case-by-case report of where the batch lost marks"). One batch, each student's first attempt at each case while
// the pass ran, no student named. "Print or save as PDF" gives the file to send the college.

export const dynamic = "force-dynamic"
export const metadata = { title: "Pilot report" }

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ""
const longDay = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })
// The pass ends at midnight starting the day after its last day, so the last day is a moment before the end.
const lastDay = (iso: string) => longDay(new Date(Date.parse(iso) - 1).toISOString())

export default async function PilotReportPage({ searchParams }: Props) {
  const { userId } = await auth()
  if (!(await isAdmin(userId))) redirect("/")

  const params = await searchParams
  const batch = one(params.event) ? await getPassBatch(one(params.event)) : null
  const college = one(params.college).trim().slice(0, 120)

  return (
    <main className="min-h-screen bg-slate-50 print:bg-white">
      <style>{PRINT_CSS + " .report-page { -webkit-print-color-adjust: exact; print-color-adjust: exact; } @media print { .case-block { break-inside: avoid; } }"}</style>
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

  return (
    <article className="report-page print-plain rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
      <header className="flex items-center justify-between gap-4 border-b-2 border-slate-900 pb-4">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/medikarya.svg" alt="" className="h-12 w-12" />
          <div>
            <p className="text-2xl font-bold tracking-tight text-[#4b8f74]">MediKarya</p>
            <p className="text-[13px] text-slate-500">Clinical case practice for MBBS students</p>
          </div>
        </div>
        <p className="text-right text-[13px] leading-snug text-slate-500">
          <span className="block text-[15px] font-semibold text-slate-900">Pilot report</span>
          medikarya.in
        </p>
      </header>

      <section className="mt-6">
        <h1 className="text-[26px] font-bold leading-tight tracking-tight text-slate-900">{college}</h1>
        <p className="mt-1 text-[15px] text-slate-600">
          {longDay(batch.startsAt)} to {lastDay(batch.endsAt)}
        </p>
      </section>

      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Students invited" value={members} />
        <Tile label="Signed up" value={signedUp} />
        <Tile label="Worked at least one case" value={report.students} />
        <Tile label="Cases worked" value={report.attempts} />
      </section>

      {report.attempts === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
          No finished cases yet from this batch while the pass ran. The report fills in as students finish cases.
        </p>
      ) : (
        <>
          <section className="mt-8">
            <SectionTitle>Case by case</SectionTitle>
            <table className="w-full text-[14px]">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[11.5px] uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Case</th>
                  <th className="py-2 pr-3 text-right font-semibold">Students</th>
                  <th className="py-2 pr-3 font-semibold">Batch average</th>
                  <th className="py-2 font-semibold">Where most marks were lost</th>
                </tr>
              </thead>
              <tbody>
                {report.cases.map((c) => (
                  <tr key={c.caseId} className="border-b border-slate-100 align-top">
                    <td className="py-2.5 pr-3 font-medium text-slate-900">{c.title}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-slate-700">{c.students}</td>
                    <td className="py-2.5 pr-3">
                      <Bar value={c.average} />
                      {c.students > 1 && (
                        <span className="mt-0.5 block text-[11.5px] text-slate-500">
                          range {c.low} to {c.high}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-slate-700">{c.lostMost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="mt-8 grid gap-6 sm:grid-cols-2">
            <div>
              <SectionTitle>Across all cases: parts of a case</SectionTitle>
              <Skills skills={report.skills} />
            </div>
            <div>
              <SectionTitle>Missed most often across the batch</SectionTitle>
              {report.missed.length === 0 ? (
                <p className="text-[14px] text-slate-500">No red flags were missed.</p>
              ) : (
                <ul className="space-y-1.5 text-[14px]">
                  {report.missed.map((g) => (
                    <li key={g.key} className="flex justify-between gap-3 border-b border-slate-100 pb-1.5">
                      <span className="text-slate-800">{g.label}</span>
                      <span className="shrink-0 tabular-nums text-slate-500">
                        {g.count} of {report.attempts} attempts
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="mt-8">
            <SectionTitle>Each case in detail</SectionTitle>
            <div className="space-y-4">
              {report.cases.map((c) => (
                <div key={c.caseId} className="case-block rounded-lg border border-slate-200 p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-[16px] font-bold text-slate-900">{c.title}</h3>
                    <span className="text-[13px] text-slate-500">
                      {c.students} {c.students === 1 ? "student" : "students"} · average {c.average}
                    </span>
                  </div>
                  <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    <Skills skills={c.skills} />
                    <div>
                      <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-slate-500">Missed by the batch</p>
                      {c.missed.length === 0 ? (
                        <p className="text-[13.5px] text-slate-500">No red flags were missed.</p>
                      ) : (
                        <ul className="space-y-1 text-[13.5px]">
                          {c.missed.map((g) => (
                            <li key={g.key} className="flex justify-between gap-3">
                              <span className="text-slate-800">{g.label}</span>
                              <span className="shrink-0 tabular-nums text-slate-500">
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

      <footer className="mt-8 border-t border-slate-200 pt-4 text-[12.5px] leading-relaxed text-slate-500">
        Each student&apos;s first finished attempt at each case during the pilot is counted, so the report shows where the batch stood before
        any retries. Scores are out of 100; the parts of a case are percentages of what each part is marked out of. No student is named.
        Questions: abhishek@medikarya.in · +91 97116 38511 · medikarya.in
      </footer>
    </article>
  )
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
      <p className="text-2xl font-bold tabular-nums text-slate-900">{value}</p>
      <p className="text-[12.5px] text-slate-500">{label}</p>
    </div>
  )
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 text-[12px] font-bold uppercase tracking-[0.08em] text-slate-500">{children}</h2>
}

function Bar({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <span className="flex items-center gap-2">
      <span className="h-2 w-28 overflow-hidden rounded-full bg-slate-100">
        <span className="block h-full rounded-full bg-[#1d5cb8]" style={{ width: `${v}%` }} />
      </span>
      <span className="tabular-nums font-semibold text-slate-900">{value}</span>
    </span>
  )
}

function Skills({ skills }: { skills: SkillRow[] }) {
  if (skills.length === 0) return <p className="text-[13.5px] text-slate-500">Not enough detail recorded.</p>
  return (
    <ul className="space-y-1.5">
      {skills.map((s) => (
        <li key={s.id} className="flex items-center justify-between gap-3 text-[13.5px]">
          <span className="text-slate-800">{s.label}</span>
          <Bar value={s.average} />
        </li>
      ))}
    </ul>
  )
}

function Survey({ survey, students }: { survey: PilotSummary; students: number }) {
  return (
    <section className="case-block mt-8">
      <SectionTitle>What the students said</SectionTitle>
      {survey.count === 0 ? (
        <p className="text-[14px] text-slate-500">No survey answers yet.</p>
      ) : (
        <>
          <p className="mb-3 text-[14px] text-slate-600">
            {survey.count} {survey.count === 1 ? "student" : "students"} answered{students ? ` (of ${students} who worked a case)` : ""}. Ratings are out of 5.
          </p>
          <div className="grid gap-6 sm:grid-cols-2">
            <ul className="space-y-1.5 text-[13.5px]">
              {PILOT_RATINGS.map((r) => {
                const v = survey.averages[r.key]
                return v === null ? null : (
                  <li key={r.key} className="flex items-center justify-between gap-3">
                    <span className="text-slate-800">{r.short}</span>
                    <span className="font-semibold tabular-nums text-slate-900">{v.toFixed(1)}</span>
                  </li>
                )
              })}
              {survey.recommendScore !== null && (
                <li className="flex items-center justify-between gap-3 border-t border-slate-100 pt-1.5">
                  <span className="text-slate-800">Would recommend to a classmate (score from -100 to 100)</span>
                  <span className="font-semibold tabular-nums text-slate-900">{survey.recommendScore}</span>
                </li>
              )}
            </ul>
            <div className="space-y-3 text-[13.5px]">
              {survey.liked.length > 0 && (
                <div>
                  <p className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-slate-500">What helped most</p>
                  <ul className="space-y-1 text-slate-700">{survey.liked.map((t, i) => <li key={i}>&ldquo;{t}&rdquo;</li>)}</ul>
                </div>
              )}
              {survey.improve.length > 0 && (
                <div>
                  <p className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-slate-500">What to improve</p>
                  <ul className="space-y-1 text-slate-700">{survey.improve.map((t, i) => <li key={i}>&ldquo;{t}&rdquo;</li>)}</ul>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  )
}
