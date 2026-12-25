"use client"

import { useState } from "react"
import { MilestoneRow } from "@/components/dashboard/milestone-row"
import type { Milestone } from "@/lib/library/milestones"

export function StudentAchievements({ milestones }: { milestones: Milestone[] }) {
  // The attempts page lists many students. Only render the medals for an open panel.
  const [expanded, setExpanded] = useState(false)
  const earned = milestones.filter(m => m.earned)
  return (
    <details onToggle={event => setExpanded(event.currentTarget.open)} className="border-b border-slate-100 px-6 py-3 text-xs text-slate-600">
      <summary className="cursor-pointer font-semibold">
        MBBS achievements &middot; {earned.length} / {milestones.length}
        {earned.length > 0 && <span> &middot; {earned.map(m => m.title).join(" / ")}</span>}
      </summary>
      {expanded && (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {milestones.map(m => (
            <MilestoneRow key={m.id} m={m} showTimestamp />
          ))}
        </ul>
      )}
    </details>
  )
}
