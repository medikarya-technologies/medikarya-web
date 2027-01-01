import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getCaseById } from "@/data/cases";
import { debriefOf } from "@/lib/cases/views";
import { fluidActionLabels } from "@/lib/simulation/fluid-infusion";
import { allow } from "@/lib/rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

// The signed-in student's latest attempt at one case, for the phone app's debrief (medikarya-app): the saved result
// (feedback_json, as the website's case page replays it) with the case's debrief, so a case finished on the website
// can be reviewed in the app too. The hidden grading audit stays on the server, as on the website
// (app/actions/case-attempts.ts). The app sends its Clerk session token as "Authorization: Bearer".
export async function GET(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!allow(`app-attempt:${userId}`, 60, 60_000)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const caseId = new URL(req.url).searchParams.get("case");
  if (!caseId) return NextResponse.json({ error: "Missing case" }, { status: 400 });

  try {
    const [{ data, error }, caseData] = await Promise.all([
      supabaseServer
        .from("case_attempts")
        .select("score, xp_earned, created_at, feedback_json")
        .eq("user_id", userId)
        .eq("case_id", caseId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      getCaseById(caseId),
    ]);
    if (error) throw error;
    if (!data?.feedback_json || typeof data.feedback_json !== "object" || !caseData) return NextResponse.json({ attempt: null });

    const { gradingAudit: _gradingAudit, ...feedback } = data.feedback_json as Record<string, any>;
    const config = caseData as Record<string, any>;
    const events: any[] = Array.isArray(feedback.simulation?.events) ? feedback.simulation.events : [];
    return NextResponse.json({
      attempt: {
        at: data.created_at,
        classic: config.scoring_mode === "classic",
        result: { ...feedback, score: data.score ?? feedback.score, xpEarned: data.xp_earned ?? feedback.xpEarned, debrief: debriefOf(config) },
        // the tests ordered, which the classic quiz is written around
        testNames: events.filter((e) => e?.type === "TEST_ORDERED" && typeof e.testName === "string").map((e) => e.testName as string),
        // the case's own names for its examination and treatments, for the timeline (as the website's debrief builds them)
        labels: {
          ...Object.fromEntries([...(config.examination ?? []), ...(config.custom_interventions ?? [])].map((m: { id: string; label: string }) => [m.id, m.label])),
          ...Object.fromEntries(fluidActionLabels(config.custom_interventions)),
        },
      },
    });
  } catch (error) {
    console.error("App attempt failed:", error);
    return NextResponse.json({ error: "We could not load that attempt just now." }, { status: 503 });
  }
}
