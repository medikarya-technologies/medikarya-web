"use server";
import { auth } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { submitSupport, type SupportResult } from "@/lib/support/submit-support";
import type { SupportInput } from "@/lib/support/support-request";

/** "Help and support" on the website (/support): the same rules as the app's (lib/support/submit-support.ts). */
export async function sendSupportRequest(input: SupportInput): Promise<SupportResult> {
    const { userId } = await auth();
    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
    return submitSupport(input, { userId, ip, source: "web" });
}
