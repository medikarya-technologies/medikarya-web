import { formatDateIST } from "@/lib/date-time";
import type { Metadata } from "next"
import { auth } from "@clerk/nextjs/server"
import { CalendarClock, Eye, SearchX, ShieldCheck, Timer } from "lucide-react"
import { TrainingShell } from "@/components/training/training-shell"
import { ROUND } from "@/components/training/assess-ui"
import { Face } from "@/components/training/faces"
import { accountEmail } from "@/lib/plans/account-email"
import { ASSESS_SETS } from "@/lib/training/catalog"
import { cleanBatchCode, type BatchState } from "@/lib/training/batches"
import { batchByCode, isMember, type Batch } from "@/lib/training/batch-server"
import { InvitePanel } from "./invite-panel"

// medikarya.in/training/join/<code>: the invite a hospital or a recruiter sends its candidates (Admin → Hiring
// batches). It says who is asking, what the assessment is and exactly what the hospital will see; then sign in, join,
// and straight on to the assessment. Joining is what lets the hospital see the scorecard, so it says so before the
// button, not after.

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Your assessment invite" }

type Props = { params: Promise<{ code: string }> }

const longDate = (at: number) => formatDateIST(at, { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })
/** A batch closes at midnight; the last day to join is the one before. */
const lastDay = (closesAt: string) => longDate(Date.parse(closesAt) - 1)

const CLOSED: Record<Exclude<BatchState, "open">, (b: Batch) => string> = {
  off: (b) => `This invite has been switched off. If you still need to take the assessment, ask ${b.orgName}.`,
  closed: (b) => `This invite closed after ${lastDay(b.closesAt)}. If you still need to take the assessment, ask ${b.orgName}.`,
  full: (b) => `Everyone this invite was made for has joined, so it is full. If you were sent it, ask ${b.orgName}.`,
}

function Problem({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <TrainingShell theme="assess" active="assess">
      <div className="mx-auto max-w-md py-10 text-center">
        <SearchX className="mx-auto h-10 w-10 text-enc-ink-3" />
        <h1 className="mt-3 text-[24px] font-bold">{title}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-enc-ink-2">{children}</p>
      </div>
    </TrainingShell>
  )
}

export default async function InvitePage({ params }: Props) {
  const code = cleanBatchCode((await params).code)
  if (!code) return <Problem title="This invite does not work">Check the link you were sent, or ask whoever sent it.</Problem>

  let batch: Batch | null
  try {
    batch = await batchByCode(code)
  } catch (error) {
    console.error("Could not read a hiring batch:", error)
    return <Problem title="We could not open this invite">Please try again in a minute.</Problem>
  }
  if (!batch) return <Problem title="This invite does not work">Check the link you were sent, or ask whoever sent it.</Problem>

  const { userId } = await auth()
  const [joined, email] = userId ? await Promise.all([isMember(batch.id, userId), accountEmail(userId)]) : [false, null]
  const set = ASSESS_SETS[batch.role]
  const minutes = set.cases.reduce((m, c) => m + c.minutes, 0)

  return (
    <TrainingShell theme="assess" active="assess">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-start">
        <div>
          <p className={ROUND}>Invitation · Skills assessment</p>
          <h1 className="mt-3 text-[34px] leading-[1.05] font-extrabold tracking-tight sm:text-[48px]">
            {batch.orgName} invites you to the {set.title.toLowerCase()} assessment
          </h1>
          <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-enc-ink-2">
            {set.cases.length} live emergencies, one after the other: you look after each patient as they get worse or better with what you do. About {minutes}{" "}
            minutes in all, on a phone or a laptop. Each round counts once.
          </p>

          <ol className="mt-7 max-w-xl space-y-2.5">
            {set.cases.map((c, i) => (
              <li key={c.id} className="flex items-center gap-4 rounded-xl border border-white/10 bg-enc-sheet/60 p-3.5">
                <span className="w-8 shrink-0 font-mono text-[12px] font-semibold tracking-[0.18em] whitespace-nowrap text-amber-400 uppercase sm:w-20">
                  <span className="sm:hidden">R{i + 1}</span>
                  <span className="hidden sm:inline">Round {i + 1}</span>
                </span>
                <Face c={c} className="h-10 w-10 ring-2 ring-white/10" />
                <span className="min-w-0 flex-1 text-[15px] font-semibold">{c.title}</span>
                <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[13px] text-enc-ink-2 tabular-nums">
                  <Timer className="h-3.5 w-3.5 text-amber-400" /> {c.minutes}:00
                </span>
              </li>
            ))}
          </ol>

          <div className="mt-7 max-w-xl rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-4">
            <p className="flex items-center gap-2 text-[14.5px] font-bold">
              <Eye className="h-4 w-4 text-amber-400" /> What {batch.orgName} will see
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[14px] leading-relaxed text-enc-ink-2">
              <li>The name and registration number you give when you begin</li>
              <li>Your account&apos;s email, so they can reach you</li>
              <li>Your scores, your scorecard, and when you joined and finished</li>
            </ul>
            <p className="mt-2 text-[13px] leading-relaxed text-enc-ink-3">Nothing else from your account.</p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-enc-sheet/80 p-6 shadow-2xl shadow-black/20 sm:p-7">
          <p className="text-[18px] font-bold">{joined ? "You are in" : "Join to begin"}</p>
          <p className="mt-1 mb-5 text-[14px] leading-relaxed text-enc-ink-2">
            {joined ? "Carry on from where you are. Your scorecard goes to them when you finish." : `Open until ${lastDay(batch.closesAt)}. The clock does not start until round 1's own Start button.`}
          </p>
          {joined || batch.state === "open" ? (
            <InvitePanel code={code} org={batch.orgName} role={batch.role} joined={joined} signedIn={!!userId} email={email} />
          ) : (
            <p className="flex items-start gap-2.5 rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-[14.5px] leading-relaxed">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              {CLOSED[batch.state as Exclude<BatchState, "open">](batch)}
            </p>
          )}
          <p className="mt-5 flex gap-2 text-[12.5px] leading-relaxed text-enc-ink-3">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            If you leave a round part way, open the assessment again on the same device and it carries on.
          </p>
        </div>
      </div>
    </TrainingShell>
  )
}
