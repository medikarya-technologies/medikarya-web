import { formatDateIST } from "@/lib/date-time";
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { auth } from "@clerk/nextjs/server"
import { CircleAlert, CircleCheck, Info, Minus, RotateCcw, TriangleAlert } from "lucide-react"
import { cn } from "@/lib/utils"
import { scoreBand } from "@/lib/library/case-library"
import { Card, Eyebrow, Score, TrainingShell } from "@/components/training/training-shell"
import { PatientAvatar } from "@/components/cases/patient-avatar"
import { ScorecardActions } from "@/components/training/scorecard-actions"
import { readScorecard } from "@/lib/training/server"
import { readReportToken, type ReportCase, type ReportPart } from "@/lib/training/report"
import { restartNote } from "@/lib/training/flow"

// A candidate's skills report: public to anyone with the link (lib/training/report.ts says why that is safe). It
// shows the first attempt at each case, what went well and what did not, and says plainly how it was taken. Drawn as
// a document an employer can read in a minute or print: the overall score first, then one section per emergency.
// Sent on WhatsApp or by email, the link shows a preview card (opengraph-image.tsx) with the name and the score.

export const dynamic = "force-dynamic"

type Props = { params: Promise<{ token: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const robots = { index: false, follow: false }
  const who = readReportToken((await params).token, process.env.SUPABASE_SECRET_KEY)
  if (!who) return { title: "Scorecard", robots }
  try {
    const { report, name } = await readScorecard(who.userId, who.role)
    const title = `${name}: ${report.title} scorecard`
    const description = report.complete
      ? `${report.overall}/100 across ${report.cases.length} live emergencies, each played once on MediKarya. Taken online, unsupervised.`
      : `A ${report.title.toLowerCase()} assessment on MediKarya, not finished yet.`
    return { title, description, robots, openGraph: { title, description, type: "article", siteName: "MediKarya" }, twitter: { card: "summary_large_image", title, description } }
  } catch {
    return { title: "Scorecard", robots }
  }
}

const longDate = (iso: string) => formatDateIST(iso, { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })

const BAND_STROKE = { ok: "text-enc-ok", warn: "text-enc-warn", crit: "text-enc-crit" } as const
const BAND_FILL = { ok: "bg-enc-ok", warn: "bg-enc-warn", crit: "bg-enc-crit" } as const

/** The overall score as a ring, in the colour of how it went. */
function ScoreRing({ value }: { value: number | null }) {
  const r = 42
  const length = 2 * Math.PI * r
  const band = value === null ? null : scoreBand(value)
  return (
    <div className="relative h-28 w-28 shrink-0">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="8" className="stroke-enc-console" />
        {value !== null && band && (
          <circle cx="50" cy="50" r={r} fill="none" strokeWidth="8" strokeLinecap="round" stroke="currentColor" className={BAND_STROKE[band]} strokeDasharray={`${(length * value) / 100} ${length}`} />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-[32px] leading-none font-semibold tabular-nums">{value ?? "–"}</span>
        <span className="mt-1 text-[11px] text-enc-ink-3">out of 100</span>
      </div>
    </div>
  )
}

/** A part's value as a number out of 100, when it is one ("67/100", "83%"). */
function asPercent(value: string): number | null {
  const m = /^(\d+)(?:\/100|%)$/.exec(value.trim())
  return m ? Math.min(100, Number(m[1])) : null
}

function Part({ part }: { part: ReportPart }) {
  const pct = asPercent(part.value)
  const ok = part.value === "Yes" || part.value === "Correct"
  return (
    <div className="rounded-lg border border-enc-line bg-enc-desk/60 px-3.5 py-3">
      <dt className="text-[12px] text-enc-ink-3">{part.label}</dt>
      <dd className={cn("mt-0.5 text-[15px] font-semibold", pct === null && (ok ? "text-enc-ok" : "text-enc-warn"))}>{part.value}</dd>
      {pct !== null && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-enc-console" aria-hidden>
          <div className={cn("h-full rounded-full", BAND_FILL[scoreBand(pct)])} style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  )
}

function Outcome({ rc }: { rc: ReportCase }) {
  if (rc.stabilised === null) return null
  // handed over before the treatment had time to work is not the same as the patient getting worse
  const [tone, Icon, text] = rc.stabilised
    ? (["text-enc-ok bg-enc-ok-soft", CircleCheck, "The patient was stabilised"] as const)
    : rc.worstStage
      ? (["text-enc-crit bg-enc-crit-soft", CircleAlert, `Not stabilised; got as far as: ${rc.worstStage}`] as const)
      : (["text-enc-warn bg-enc-warn-soft", Minus, "Not yet settled when the case ended"] as const)
  return (
    <p className={cn("mt-4 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-semibold", tone)}>
      <Icon className="h-4 w-4 shrink-0" /> {text}
    </p>
  )
}

export default async function SkillsReportPage({ params }: Props) {
  const { token } = await params
  const who = readReportToken(token, process.env.SUPABASE_SECRET_KEY)
  if (!who) notFound()

  let viewer: string | null = null
  try {
    viewer = (await auth()).userId
  } catch {
    // read signed out, as an employer usually does
  }
  const { report, name, registration, opens } = await readScorecard(who.userId, who.role)
  const lastDone = report.cases.map((c) => c.completedAt).filter((d): d is string => !!d).sort().pop()

  return (
    <TrainingShell theme="report">
      <ScorecardActions path={`/training/report/${token}`} mine={viewer === who.userId} />
      {/* the scorecard's head: dark, as the hall the rounds were played in, with the result in the middle of it */}
      <div className="dark overflow-hidden rounded-2xl [-webkit-print-color-adjust:exact] [print-color-adjust:exact]">
        <div className="relative bg-enc-desk text-enc-ink">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_120%_at_85%_0%,rgba(251,191,36,0.16),transparent)]" />
          <div className="relative flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div className="min-w-0">
              <p className="font-mono text-[12px] font-semibold tracking-[0.2em] text-amber-400 uppercase">MediKarya scorecard</p>
              <h1 className="mt-2 text-[32px] leading-tight font-extrabold tracking-tight sm:text-[38px]">{name}</h1>
              <p className="mt-1.5 text-[15px] text-enc-ink-2">
                {report.title} assessment{lastDone ? ` · completed ${longDate(lastDone)}` : ""}
              </p>
              {registration && (
                <p className="mt-1 text-[13.5px] text-enc-ink-3">
                  Registration no. <span className="font-mono text-enc-ink-2">{registration}</span> (as given by the candidate, not checked)
                </p>
              )}
              <p className="mt-4 max-w-md text-[14px] leading-relaxed text-enc-ink-3">
                {report.complete
                  ? `The average of ${report.cases.length} rounds, each a live emergency played once, where the patient gets worse until the right things are done in time.`
                  : "Not every round is done yet, so there is no overall score."}
              </p>
            </div>
            <ScoreRing value={report.overall} />
          </div>
          <div className="relative grid border-t border-white/10" style={{ gridTemplateColumns: `repeat(${report.cases.length}, minmax(0, 1fr))` }}>
            {report.cases.map((rc, i) => (
              <div key={rc.case.id} className={cn("px-6 py-4 sm:px-8", i > 0 && "border-l border-white/10")}>
                <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-amber-400 uppercase">Round {i + 1}</p>
                <div className="mt-1 flex items-baseline justify-between gap-3">
                  <p className="truncate text-[14px] text-enc-ink-2">{rc.case.title}</p>
                  {rc.done && rc.score !== null ? <Score value={rc.score} className="text-[22px]" /> : <span className="font-mono text-enc-ink-3">–</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 space-y-5">
        {report.cases.map((rc, i) => (
          <Card key={rc.case.id} className="break-inside-avoid p-6 sm:p-7">
            <div className="flex items-start gap-4">
              <PatientAvatar age={rc.case.patient.age} gender={rc.case.patient.gender} seed={rc.case.id} className="h-14 w-14" />
              <div className="min-w-0 flex-1">
                <Eyebrow className="font-mono tracking-[0.18em] text-amber-700 dark:text-amber-400">Round {i + 1}</Eyebrow>
                <h2 className="mt-0.5 text-[19px] leading-snug font-bold">{rc.case.title}</h2>
                <p className="mt-0.5 text-[13px] text-enc-ink-3">
                  {rc.case.setting} · {rc.case.minutes} minutes on the clock
                </p>
              </div>
              <div className="shrink-0 text-right">
                {rc.done && rc.score !== null ? <Score value={rc.score} className="text-[30px] leading-none" /> : <span className="font-mono text-[30px] leading-none text-enc-ink-3">–</span>}
                <p className="mt-1 text-[11px] text-enc-ink-3">out of 100</p>
              </div>
            </div>

            {!rc.done ? (
              <p className="mt-4 text-[14px] text-enc-ink-3">Not taken yet.</p>
            ) : (
              <>
                <Outcome rc={rc} />
                {restartNote(opens?.get(rc.case.id)) && (
                  <p className="mt-2 flex gap-1.5 rounded-md bg-enc-warn-soft px-2.5 py-1.5 text-[13px] leading-snug font-medium text-enc-warn">
                    <RotateCcw className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {restartNote(opens?.get(rc.case.id))}
                  </p>
                )}
                <dl className="mt-4 grid gap-2.5 sm:grid-cols-3">
                  {rc.parts.map((p) => (
                    <Part key={p.label} part={p} />
                  ))}
                </dl>
                {rc.notes.length > 0 && (
                  <div className="mt-5 border-t border-enc-line pt-4">
                    <Eyebrow>What to look at</Eyebrow>
                    <ul className="mt-2.5 space-y-1.5">
                      {rc.notes.map((n) => (
                        <li key={n} className="flex gap-2 text-[14px] leading-snug text-enc-ink-2">
                          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-enc-warn" />
                          {n}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </Card>
        ))}
      </div>

      <div className="mt-6 flex gap-3 rounded-xl border border-dashed border-enc-line-strong p-5">
        <Info className="h-5 w-5 shrink-0 text-enc-ink-3" />
        <p className="text-[13px] leading-relaxed text-enc-ink-2">
          How this was taken: online, unsupervised, on the candidate&apos;s own account. The rounds are played in order, and each counts its first finished attempt only; a round opened afresh more than once is marked above. Steps and timings are marked against current Indian and international guidelines; the written handover or assessment is marked by an AI examiner. Read it as a picture of how the candidate works under pressure, alongside your own interview.
        </p>
      </div>
    </TrainingShell>
  )
}
