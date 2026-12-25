import { Check } from "lucide-react"
import { formatDateTimeIST } from "@/lib/date-time"
import { relativeDay } from "@/lib/library/relative-day"
import type { Milestone } from "@/lib/library/milestones"
import { cn } from "@/lib/utils"
import { AchievementMedal } from "./achievement-medal"
import { MilestoneIcon } from "./milestone-icon"

function MilestoneRow({ m, showTimestamp = false }: { m: Milestone; showTimestamp?: boolean }) {
  const filled = m.fraction === undefined ? undefined : Math.min(99, Math.round(Math.max(0, m.fraction) * 100))
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      {m.earned ? (
        <AchievementMedal id={m.id} size="compact" />
      ) : (
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-enc-console text-enc-ink-3" aria-hidden>
          <MilestoneIcon id={m.id} className="size-5" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <span className={cn("text-[14px] font-medium", m.earned ? "text-enc-ink" : "text-enc-ink-2")}>
            {m.title}
            <span className="sr-only">{m.earned ? " (reached)" : " (not yet)"}</span>
          </span>
          {m.earned && (
            <span className="flex shrink-0 items-center gap-1 text-[12px] text-enc-ink-3" suppressHydrationWarning>
              <Check className="h-3.5 w-3.5 text-brand-600" strokeWidth={2.4} aria-hidden />
              {m.earnedAt && <time dateTime={m.earnedAt}>{showTimestamp ? formatDateTimeIST(m.earnedAt) : relativeDay(m.earnedAt)}</time>}
            </span>
          )}
        </p>
        <p className="mt-0.5 text-[12.5px] leading-snug text-enc-ink-3">{m.earned ? m.detail : (m.progress ?? m.detail)}</p>
        {!m.earned && filled !== undefined && (
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-enc-line" aria-hidden>
            <div className="h-full rounded-full bg-brand-600" style={{ width: `${filled === 0 ? 0 : Math.max(6, filled)}%` }} />
          </div>
        )}
      </div>
    </li>
  )
}

export function MilestoneSections({ earned, goals, admin = false }: {
  earned: Milestone[]
  goals: Milestone[]
  admin?: boolean
}) {
  const sections = [
    { title: "Earned badges", items: earned },
    { title: "In progress", items: goals },
  ]

  return (
    <div className={admin ? "mt-3 space-y-3" : "divide-y divide-enc-line"}>
      {sections.map(({ title, items }) => items.length > 0 && (
        <section key={title}>
          <h3 className={cn(
            "flex items-center justify-between bg-enc-desk px-4 py-2 text-[13px] font-semibold text-enc-ink",
            admin ? "rounded-lg" : "border-b border-enc-line"
          )}>
            {title}
            <span className="text-xs font-medium tabular-nums text-enc-ink-3">{items.length}</span>
          </h3>
          <ul className={admin ? "grid gap-x-2 sm:grid-cols-2" : "divide-y divide-enc-line"}>
            {items.map(m => <MilestoneRow key={m.id} m={m} showTimestamp={admin} />)}
          </ul>
        </section>
      ))}
    </div>
  )
}
