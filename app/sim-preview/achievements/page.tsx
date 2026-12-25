import { StudentAchievements } from "@/app/admin/attempts/student-achievements"
import { notFound } from "next/navigation"
import { AchievementMedal } from "@/components/dashboard/achievement-medal"
import { Achievements } from "@/components/dashboard/achievements"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { getCases } from "@/data/cases"
import { sampleMilestones, sampleProgress } from "../_sample"

export default async function AchievementsPreview({ searchParams }: { searchParams: Promise<{ empty?: string; medals?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound()
  const cases = await getCases()
  const { empty, medals } = await searchParams
  const progress = sampleProgress(cases, empty === "1")
  const milestones = sampleMilestones(cases, progress)
  if (medals === "admin") {
    return (
      <div className="mx-auto max-w-5xl rounded-3xl border border-slate-200 bg-white">
        <StudentAchievements milestones={milestones} />
      </div>
    )
  }
  if (medals === "1") {
    return (
      <ul className="grid grid-cols-3 gap-3 bg-enc-desk p-5 sm:grid-cols-5">
        {milestones.map(m => (
          <li key={m.id} className="flex flex-col items-center gap-3 rounded-2xl border border-enc-line bg-enc-sheet py-4 text-center text-sm font-semibold text-enc-ink">
            <AchievementMedal id={m.id} />
            {m.title}
          </li>
        ))}
      </ul>
    )
  }
  return (
    <DashboardLayout activeHref="/dashboard/achievements" userName="Abhishek Singh">
      <Achievements milestones={milestones} />
    </DashboardLayout>
  )
}
