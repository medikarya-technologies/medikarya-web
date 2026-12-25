import "server-only";
import { supabaseServer } from "@/lib/supabase/server";
import { practiceStreak } from "./milestones";
import type { AttemptRecord } from "./case-library";

const PAGE = 500;

// Keep the same practice scope for the dashboard, achievements and admin registry.
function practiceRows(columns: string) {
    return supabaseServer.from("case_attempts").select(columns)
        .not("case_id", "like", "nursing-%")
        .not("case_id", "like", "assess-%")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false });
}

export async function studentAttempts(userId: string): Promise<AttemptRecord[]> {
    const rows: AttemptRecord[] = [];
    for (let start = 0; ; start += PAGE) {
        const { data, error } = await practiceRows("id, case_id, score, xp_earned, time_taken, created_at, provisional:feedback_json->>provisional")
            .eq("user_id", userId).range(start, start + PAGE - 1).returns<AttemptRecord[]>();
        if (error) throw error;
        rows.push(...data);
        if (data.length < PAGE) return rows;
    }
}

export async function registryActivity() {
    const activity = new Map<string, { created_at: string }[]>();
    for (let start = 0; ; start += PAGE) {
        const { data, error } = await practiceRows("user_id, created_at")
            .range(start, start + PAGE - 1).returns<{ user_id: string; created_at: string }[]>();
        if (error) throw error;
        for (const row of data) {
            const rows = activity.get(row.user_id) ?? [];
            rows.push(row);
            activity.set(row.user_id, rows);
        }
        if (data.length < PAGE) return activity;
    }
}

// Keep the profile snapshot for legacy readers. Displayed streaks expire from the attempt dates at read time.
export async function syncPractice(userId: string) {
    try {
        const streak = practiceStreak(await studentAttempts(userId));
        if (!streak.lastDay) return;
        const values = {
            current_streak: streak.current,
            longest_streak: streak.best,
            last_active_date: streak.lastDay,
        };
        const { error } = await supabaseServer.from("user_profiles")
            .upsert({ clerk_user_id: userId, role: "student", ...values },
                { onConflict: "clerk_user_id", ignoreDuplicates: true });
        if (error) throw error;
        const updated = await supabaseServer.from("user_profiles")
            .update({ ...values, updated_at: new Date().toISOString() })
            .eq("clerk_user_id", userId)
            .or(`last_active_date.is.null,last_active_date.lte.${streak.lastDay}`);
        if (updated.error) throw updated.error;
    } catch (error) {
        console.error("Could not refresh practice streak", error);
    }
}
