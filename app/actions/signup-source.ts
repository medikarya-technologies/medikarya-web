"use server";

// Saving where a student account came from (lib/signup-source.ts; columns from scripts/add_signup_source.sql).
// Both work before the SQL is run: the first visit is simply tried again on a later visit, and the question is not
// asked. Admins are left out of both; test-mode users take part (so it can be tested) and are left out of the counts.

import { cookies } from "next/headers";
import { auth } from "@clerk/nextjs/server";
import { supabaseServer } from "@/lib/supabase/server";
import { decodeFirstVisit, heardFromAnswer, visitBelongsToAccount, FIRST_VISIT_COOKIE } from "@/lib/signup-source";

/** A student's account row (null for admins and for accounts whose row is not there yet). */
async function studentRow(userId: string, columns: string): Promise<{ row: Record<string, unknown> | null; missingColumns: boolean; noRow?: boolean }> {
    const { data, error } = await supabaseServer.from("user_profiles").select(`role, ${columns}`).eq("clerk_user_id", userId).maybeSingle();
    if (error) {
        // 42703: a column that does not exist yet (the SQL has not been run)
        if (error.code !== "42703") console.error("[signup-source] Could not read the profile:", error.message);
        return { row: null, missingColumns: error.code === "42703" };
    }
    if (!data) return { row: null, missingColumns: false, noRow: true };
    if ((data as { role?: string }).role === "admin") return { row: null, missingColumns: false };
    return { row: data as unknown as Record<string, unknown>, missingColumns: false };
}

/**
 * Saves this browser's first visit on the signed-in account, once. "done" means nothing more to do from this browser
 * (saved, already had one, not this account's, or not a student); "retry" means try on a later visit (the profile
 * row or the columns are not there yet). The dashboard calls it once per browser and account.
 */
export async function syncFirstVisit(): Promise<"done" | "retry"> {
    const { userId } = await auth();
    if (!userId) return "retry";
    const visit = decodeFirstVisit((await cookies()).get(FIRST_VISIT_COOKIE)?.value);
    if (!visit) return "done";

    const { row, missingColumns, noRow } = await studentRow(userId, "created_at, signup_source");
    // The columns are not there yet, or the Clerk webhook / the dashboard's own check has not made the row yet
    if (missingColumns || noRow) return "retry";
    if (!row || row.signup_source) return "done";
    if (!visitBelongsToAccount(visit, new Date(String(row.created_at)).getTime())) return "done";

    const { error } = await supabaseServer
        .from("user_profiles")
        .update({
            signup_source: visit.source,
            signup_host: visit.host,
            signup_tags: Object.keys(visit.tags).length ? visit.tags : null,
            signup_landing: visit.landing,
            first_visit_at: new Date(visit.at).toISOString(),
        })
        .eq("clerk_user_id", userId)
        .is("signup_source", null);
    if (error) {
        console.error("[signup-source] Could not save the first visit:", error.message);
        return "retry";
    }
    return "done";
}

/** Whether to ask the signed-in student "How did you hear about MediKarya?": only students who have not answered. */
export async function shouldAskHeardFrom(): Promise<boolean> {
    const { userId } = await auth();
    if (!userId) return false;
    const { row } = await studentRow(userId, "heard_from");
    return !!row && !row.heard_from;
}

/** Saves the answer (or "skipped"). The first answer stays: a second tab cannot change it. */
export async function saveHeardFrom(key: string, note?: string): Promise<boolean> {
    const { userId } = await auth();
    if (!userId) return false;
    const answer = heardFromAnswer(key, note);
    if (!answer) return false;
    const { error } = await supabaseServer
        .from("user_profiles")
        .update({ heard_from: answer.heardFrom, heard_from_note: answer.note, heard_from_at: new Date().toISOString() })
        .eq("clerk_user_id", userId)
        .is("heard_from", null);
    if (error) {
        console.error("[signup-source] Could not save the answer:", error.message);
        return false;
    }
    return true;
}
