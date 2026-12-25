import { Award, BookOpenCheck, CalendarCheck, Compass, Flame, Globe, GraduationCap, Medal, Sparkles, Star, Target, Trophy, Zap, type LucideIcon } from "lucide-react"
import type { MilestoneId } from "@/lib/library/milestones"

const MILESTONE_ICON: Record<MilestoneId, LucideIcon> = {
  first_case: Sparkles, cases_5: BookOpenCheck, cases_10: Medal, cases_25: Trophy,
  specialties_5: Compass, specialties_10: Globe, xp_250: Zap,
  streak_3: Flame, streak_7: CalendarCheck, score_80: Target, score_90: Star,
  specialty_complete: Award, all_cases: GraduationCap,
}

export function MilestoneIcon({ id, className }: { id: string; className?: string }) {
  const Icon = MILESTONE_ICON[id as MilestoneId] ?? Sparkles
  return <Icon className={className} strokeWidth={1.9} aria-hidden="true" />
}
