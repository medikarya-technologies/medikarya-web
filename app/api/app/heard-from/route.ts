import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { saveHeardFrom } from "@/app/actions/signup-source";
import { allow } from "@/lib/rate-limit";

// The phone app's answer to "How did you find MediKarya?". Saved exactly as the dashboard's dialog saves it
// (saveHeardFrom: user_profiles.heard_from, first answer kept), so /admin/sources counts app and site together.
// The app sends its Clerk session token as "Authorization: Bearer".
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!allow(`app-heard:${userId}`, 10, 60_000)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const body = (await req.json().catch(() => null)) as { key?: unknown; note?: unknown } | null;
  if (typeof body?.key !== "string") return NextResponse.json({ error: "Missing answer" }, { status: 400 });

  const ok = await saveHeardFrom(body.key, typeof body.note === "string" ? body.note : undefined);
  return NextResponse.json({ ok }, { status: ok ? 200 : 400 });
}
