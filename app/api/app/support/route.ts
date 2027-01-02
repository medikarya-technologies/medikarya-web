import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { clientIp } from "@/lib/rate-limit";
import { submitSupport } from "@/lib/support/submit-support";
import type { SupportInput } from "@/lib/support/support-request";

// "Help and support" from the phone app (medikarya-app, src/app/support.tsx). The app cannot call a server action, so
// it posts here and gets the website form's answer (lib/support/submit-support.ts). A signed-in student sends their
// Clerk session token as "Authorization: Bearer", which auth() reads; anyone else includes an email to reply to.
export async function POST(req: Request) {
    const body = (await req.json().catch(() => null)) as SupportInput | null;
    if (!body || typeof body !== "object") return NextResponse.json({ ok: false, reason: "invalid", message: "We could not read that." }, { status: 400 });
    const { userId } = await auth();
    const { topic, message, email, appVersion, platform } = body;
    const result = await submitSupport({ topic, message, email, appVersion, platform }, { userId, ip: clientIp(req), source: "app" });
    const status = result.ok ? 200 : result.reason === "too-many" ? 429 : result.reason === "unavailable" ? 503 : 400;
    return NextResponse.json(result, { status });
}
