"use client"

import { useState } from "react"
import { MilestoneSections } from "@/components/dashboard/milestone-row"
import { groupMilestones, type Milestone } from "@/lib/library/milestones"

export function StudentAchievements({ milestones }: { milestones: Milestone[] }) {
  // The attempts page lists many students. Only render the medals for an open panel.
  const [expanded, setExpanded] = useState(false)
  const { earned, goals } = groupMilestones(milestones)
  return (
    <details onToggle={event => setExpanded(event.currentTarget.open)} className="border-b border-slate-100 px-6 py-3 text-xs text-slate-600">
      <summary className="cursor-pointer font-semibold">
        MBBS achievements &middot; {earned.length} / {milestones.length}
        {earned.length > 0 && <span> &middot; {earned.map(m => m.title).join(" / ")}</span>}
      </summary>
      {expanded && <MilestoneSections earned={earned} goals={goals} admin />}
    </details>
  )
}
