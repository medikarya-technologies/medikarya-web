"use server";

import { studentAttempts } from "@/lib/library/practice-server";
import { auth } from "@clerk/nextjs/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getCases } from "@/data/cases";
import { NO_STATS, type CaseProgress, type DashboardStats } from "@/lib/library/case-library";
import { practiceSummary } from "@/lib/library/practice-summary";
import type { Milestone } from "@/lib/library/milestones";
import { myWorkshopCertificates } from "@/lib/studio/source";
import { CASE_STUDIO_URL } from "@/lib/site-links";
import type { MyCertificate } from "@/components/dashboard/certificate-card";

/** The signed-in student's workshop certificates, for a card on the dashboard. Empty if none or the studio cannot be read. */
export async function getMyCertificates(): Promise<MyCertificate[]> {
    try {
        const { userId } = await auth();
        if (!userId) return [];
        const { data } = await supabaseServer.from("user_profiles").select("email").eq("clerk_user_id", userId).maybeSingle();
        if (!data?.email) return [];
        return (await myWorkshopCertificates(data.email)).map((c) => ({
            credentialId: c.credentialId,
            title: c.title,
            issuedAt: c.issuedAt,
            url: `${CASE_STUDIO_URL}/certificate/${c.credentialId}`,
            verifyUrl: `https://www.medikarya.in/verify/${c.credentialId}`,
        }));
    } catch (error) {
        console.error("Could not read the student's certificates:", error);
        return [];
    }
}

/**
 * Use the same practice history for profile, dashboard and milestones.
 */
export async function getDashboardData(): Promise<{ stats: DashboardStats; progress: Record<string, CaseProgress>; milestones: Milestone[] }> {
    const empty = { stats: NO_STATS, progress: {}, milestones: [] as Milestone[] };
    try {
        // Always derive userId from the server-side session — never from client input
        const { userId } = await auth();
        if (!userId) return empty;

        const [rows, cases] = await Promise.all([studentAttempts(userId), getCases()]);
        return practiceSummary(rows, cases);
    } catch (err) {
        console.error("Dashboard stats action failed:", err);
        return empty;
    }
}

/** Kept for callers that only want the numbers. */
export async function getDashboardStats(): Promise<DashboardStats> {
    return (await getDashboardData()).stats;
}
