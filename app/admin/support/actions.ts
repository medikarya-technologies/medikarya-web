"use server";
import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/plans/access";

/** Admin, Support: marks a request resolved once it has been answered, or opens it again. */
export async function setSupportStatus(id: number, status: "open" | "resolved"): Promise<{ ok: boolean }> {
    const { userId } = await auth();
    if (!(await isAdmin(userId))) return { ok: false };
    if (!Number.isInteger(id) || (status !== "open" && status !== "resolved")) return { ok: false };
    const { error } = await supabaseServer
        .from("support_requests")
        .update({ status, resolved_at: status === "resolved" ? new Date().toISOString() : null })
        .eq("id", id);
    if (error) {
        console.error("Could not update a support request:", error);
        return { ok: false };
    }
    revalidatePath("/admin/support");
    return { ok: true };
}
