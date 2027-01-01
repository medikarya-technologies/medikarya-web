import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { evaluateSimulation } from "@/app/actions/evaluate";

// Scores a case played in the phone app. The app runs the same engine as the website (copied from lib/simulation)
// and sends its event log, exactly what the website's bedside sends to evaluateSimulation. That function checks the
// plan and rate limits (checkAiAccess), replays the log against the server's own copy of the case, saves the attempt
// (case_attempts, streak, milestones) and returns the result with the debrief. The app sends its Clerk session token
// as "Authorization: Bearer", which auth() reads like the site's cookie.
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { caseId?: unknown; events?: unknown; timeTaken?: unknown } | null;
  if (typeof body?.caseId !== "string" || !Array.isArray(body.events)) {
    return NextResponse.json({ error: "Missing case or events" }, { status: 400 });
  }
  const timeTaken = typeof body.timeTaken === "number" && Number.isFinite(body.timeTaken) ? Math.max(0, Math.round(body.timeTaken)) : 0;

  try {
    const result = await evaluateSimulation(body.events, { id: body.caseId }, timeTaken);
    return NextResponse.json(result);
  } catch (error) {
    console.error("App scoring failed:", error);
    return NextResponse.json({ error: "We could not score this attempt just now. Your work is saved on your phone; try again." }, { status: 503 });
  }
}
