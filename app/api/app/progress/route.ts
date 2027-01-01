import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getCases } from "@/data/cases";
import { getSkillProfile } from "@/app/actions/skills";
import { indiaDay } from "@/lib/date-time";
import { specialtyStrength } from "@/lib/library/case-library";
import { practiceStreak } from "@/lib/library/milestones";
import { studentAttempts } from "@/lib/library/practice-server";
import { isPracticeCase, practiceSummary } from "@/lib/library/practice-summary";
import { allow } from "@/lib/rate-limit";

// The student's record for the phone app (medikarya-app): the same numbers the dashboard and Progress page show,
// worked out the same way (practiceSummary, getSkillProfile), so the app and the website never disagree. The app
// keeps no record of its own: attempts played in it are saved here by /api/app/evaluate like any other. The app
// sends its Clerk session token as "Authorization: Bearer", which auth() reads like the site's cookie.
export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!allow(`app-progress:${userId}`, 60, 60_000)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  try {
    const now = new Date();
    const [rows, cases, skills] = await Promise.all([studentAttempts(userId), getCases(), getSkillProfile()]);
    const { stats, progress, milestones } = practiceSummary(rows, cases, now);
    // Each India day with practice, and how many cases were done that day (the app's calendar and daily goal).
    // Attempts awaiting a grade count, as they do for the streak.
    const practice = rows.filter((r) => isPracticeCase(r.case_id));
    const activity: Record<string, number> = {};
    for (const r of practice) {
      const day = indiaDay(r.created_at);
      if (day) activity[day] = (activity[day] ?? 0) + 1;
    }
    return NextResponse.json({
      stats,
      progress,
      milestones,
      skills,
      specialties: specialtyStrength(cases, progress),
      activity,
      bestStreak: practiceStreak(practice, indiaDay(now)).best,
      today: indiaDay(now),
    });
  } catch (error) {
    console.error("App progress failed:", error);
    return NextResponse.json({ error: "We could not load your record just now." }, { status: 503 });
  }
}
