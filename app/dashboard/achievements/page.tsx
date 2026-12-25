import { getDashboardData } from "@/app/actions/dashboard"
import { Achievements } from "@/components/dashboard/achievements"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"

export const dynamic = "force-dynamic"
export const metadata = { title: "Achievements" }

export default async function AchievementsPage() {
  const { milestones } = await getDashboardData()
  return (
    <DashboardLayout>
      <Achievements milestones={milestones} />
    </DashboardLayout>
  )
}
