import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import { supabaseServer } from "@/lib/supabase/server";
import { PLAN_LIMITS, PLAN_NAME } from "@/lib/plans/limits";
import { getPlanStatus } from "@/lib/plans/server";
import { allow } from "@/lib/rate-limit";
import { shouldAskHeardFrom } from "@/app/actions/signup-source";

// The phone app (medikarya-app) calls this once each time it opens signed in. The app sends its Clerk session token
// as "Authorization: Bearer", which auth() reads like the site's cookie. It answers with who the student is and
// their plan, so the app can lock what the plan does not include, and it notes the visit in app_users, so we know
// which accounts use the app. Limits are still enforced when a case starts, never by the app.
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!allow(`app-me:${userId}`, 30, 60_000)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const body = (await req.json().catch(() => null)) as { platform?: unknown; appVersion?: unknown } | null;
  const short = (v: unknown) => (typeof v === "string" ? v.slice(0, 40) : null);

  try {
    // askHeardFrom: the same "How did you find MediKarya?" the dashboard asks, once per account (students only). An
    // answer given on the website counts here too, and the other way round.
    const [status, profile, askHeardFrom] = await Promise.all([
      getPlanStatus(userId),
      supabaseServer.from("user_profiles").select("email, full_name").eq("clerk_user_id", userId).maybeSingle(),
      shouldAskHeardFrom().catch(() => false),
    ]);

    // The Clerk webhook normally fills user_profiles; a brand-new account can get here first.
    let email: string | null = profile.data?.email ?? null;
    let name: string | null = profile.data?.full_name ?? null;
    if (!email) {
      const user = await currentUser();
      email = user?.primaryEmailAddress?.emailAddress ?? null;
      name = name ?? ([user?.firstName, user?.lastName].filter(Boolean).join(" ") || null);
    }

    // first_seen_at is left out, so the table's default sets it on the first visit and later visits keep it.
    const seen = await supabaseServer.from("app_users").upsert(
      { clerk_user_id: userId, email, platform: short(body?.platform), app_version: short(body?.appVersion), last_seen_at: new Date().toISOString() },
      { onConflict: "clerk_user_id" }
    );
    if (seen.error) console.error("Could not note the app visit:", seen.error.message);

    const limits = PLAN_LIMITS[status.plan];
    // Infinity does not survive JSON; null means "no limit".
    const cap = (n: number) => (Number.isFinite(n) ? n : null);
    return NextResponse.json({
      email,
      name,
      plan: status.plan,
      planName: PLAN_NAME[status.plan],
      // admins open every case, so the app shows them nothing locked
      admin: status.admin,
      liveEver: status.liveEver,
      grantEnds: status.grant?.endsAt ?? null,
      askHeardFrom,
      limits: { maxDifficulty: limits.maxDifficulty, casesPerDay: cap(limits.casesPerDay), livePerDay: cap(limits.livePerDay), liveEver: cap(limits.liveEver) },
    });
  } catch (error) {
    console.error("App account check failed:", error);
    return NextResponse.json({ error: "Could not read your account" }, { status: 503 });
  }
}
