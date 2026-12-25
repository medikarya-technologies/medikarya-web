import Link from "next/link"
import { ArrowRight, Check, Trophy } from "lucide-react"
import { formatDateIST } from "@/lib/date-time"
import type { Milestone } from "@/lib/library/milestones"
import { PageContainer, PageHeader } from "./dashboard-ui"
import { AchievementMedal } from "./achievement-medal"
import { MilestoneIcon } from "./milestone-icon"

function EarnedBadge({ goal }: { goal: Milestone }) {
  return (
    <li className="flex items-center gap-4 rounded-2xl border border-enc-line bg-enc-sheet px-5 py-5 shadow-enc-sheet sm:flex-col sm:gap-0 sm:text-center">
      <AchievementMedal id={goal.id} />
      <div className="flex flex-1 flex-col sm:mt-3">
        <h3 className="text-[17px] font-semibold tracking-tight text-enc-ink">{goal.title}</h3>
        <p className="mt-1 flex-1 text-sm text-enc-ink-2">{goal.detail}</p>
        <div className="mt-3 flex items-center gap-1 text-xs font-medium text-brand-700 sm:justify-center">
          <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
          {goal.earnedAt ? <time dateTime={goal.earnedAt}>{formatDateIST(goal.earnedAt)}</time> : "Earned"}
        </div>
      </div>
    </li>
  )
}

function Goal({ goal }: { goal: Milestone }) {
  const percent = Math.min(100, Math.max(0, (goal.fraction ?? 0) * 100))
  return (
    <li className="flex items-center gap-4 rounded-xl border border-enc-line bg-enc-sheet p-4 shadow-enc-sheet">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-enc-console text-enc-ink-2">
        <MilestoneIcon id={goal.id} className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-[15px] font-semibold text-enc-ink">{goal.title}</h3>
        <p className="mt-0.5 text-[13px] text-enc-ink-2">{goal.progress ?? goal.detail}</p>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-enc-line" aria-hidden>
          <div className="h-full rounded-full bg-brand-600" style={{ width: `${percent}%` }} />
        </div>
      </div>
    </li>
  )
}

export function Achievements({ milestones }: { milestones: Milestone[] }) {
  const earned = milestones.filter(m => m.earned)
    .sort((a, b) => Date.parse(b.earnedAt!) - Date.parse(a.earnedAt!))
  const goals = milestones.filter(m => !m.earned)
    .sort((a, b) => (b.fraction ?? 0) - (a.fraction ?? 0))
  return (
    <PageContainer className="max-w-[1280px]">
      <PageHeader eyebrow="Practice" title="Achievements" actions={milestones.length > 0 && (
        <div className="w-full sm:w-56">
          <p className="flex items-center gap-2 text-sm font-medium text-enc-ink">
            <Trophy className="size-4 text-brand-600" aria-hidden />
            {earned.length} of {milestones.length} earned
          </p>
          <div className="mt-2 flex gap-1" aria-hidden>
            {milestones.map((m, i) => (
              <div key={m.id} className={`h-2 flex-1 rounded-full ${i < earned.length ? "bg-brand-600" : "bg-enc-line-strong"}`} />
            ))}
          </div>
        </div>
      )} />
      {milestones.length === 0 ? (
        <p className="mt-6 text-enc-ink-2">We couldn't load your achievements. Please refresh the page.</p>
      ) : (
        <div id="achievements" className="mt-8 space-y-8">
          {earned.length > 0 ? (
            <section>
              <h2 className="mb-3 text-lg font-semibold text-enc-ink">Earned badges</h2>
              <ul className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
                {earned.map(m => <EarnedBadge key={m.id} goal={m} />)}
              </ul>
            </section>
          ) : (
            <section className="rounded-2xl border border-enc-line bg-enc-sheet p-6 shadow-enc-sheet">
              <h2 className="text-lg font-semibold text-enc-ink">Earn your first badge</h2>
              <p className="mt-1 text-sm text-enc-ink-2">Finish a case to unlock your first achievement.</p>
              <Link className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-brand-700" href="/dashboard/cases">
                Choose a case <ArrowRight className="size-4" aria-hidden />
              </Link>
            </section>
          )}
          {goals.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold text-enc-ink">In progress</h2>
              <ul className="grid gap-4 md:grid-cols-2">
                {goals.map(m => <Goal key={m.id} goal={m} />)}
              </ul>
            </section>
          )}
        </div>
      )}
    </PageContainer>
  )
}
