import "server-only";
import { supabaseServer } from "@/lib/supabase/server";
import { allow } from "@/lib/rate-limit";
import { deliver, mailSession } from "@/lib/email/zoho";
import { normaliseSupport, SUPPORT_INBOX, SUPPORT_PER_HOUR, supportEmail, type SupportInput, type SupportSource } from "./support-request";

// Stores a "Help and support" request and emails it to the support inbox. The website's form (app/actions/support.ts)
// and the phone app (app/api/app/support/route.ts) both come here, so they follow the same rules: anyone can write,
// a signed-in student is answered at their account's email, anyone else gives one, and only a handful an hour.
// The request is stored first: if the email to the team fails, it is still in Admin, Support.

export type SupportResult =
    | { ok: true }
    | { ok: false; reason: "invalid" | "no-email" | "too-many" | "unavailable"; message: string };

export async function submitSupport(input: SupportInput, who: { userId: string | null; ip: string; source: SupportSource }): Promise<SupportResult> {
    const checked = normaliseSupport(input);
    if (!checked.ok) return { ok: false, reason: "invalid", message: checked.message };
    const { request } = checked;

    if (!allow(`support:${who.userId ?? who.ip}`, SUPPORT_PER_HOUR, 3_600_000)) {
        return { ok: false, reason: "too-many", message: "You have sent several requests in the last hour. We will reply to those first." };
    }

    try {
        // A signed-in student is answered at their account's email; the one they typed is only for someone signed out.
        let email = request.email;
        let name: string | null = null;
        if (who.userId) {
            const { data } = await supabaseServer.from("user_profiles").select("email, full_name").eq("clerk_user_id", who.userId).maybeSingle();
            email = data?.email || email;
            name = data?.full_name ?? null;
        }
        if (!email) return { ok: false, reason: "no-email", message: "Add your email address, so we can reply." };

        const { error } = await supabaseServer.from("support_requests").insert({
            user_id: who.userId,
            email,
            name,
            topic: request.topic,
            message: request.message,
            source: who.source,
            context: request.context,
        });
        if (error) throw error;

        try {
            const mail = supportEmail(request, { email, name, signedIn: !!who.userId }, who.source);
            await deliver(await mailSession(), SUPPORT_INBOX, mail);
        } catch (mailError) {
            // Stored already: the team sees it in Admin, Support even when the email does not go.
            console.error("Support request stored, but the email to the team failed:", mailError);
        }
        return { ok: true };
    } catch (error) {
        // Most likely the table has not been created yet (scripts/add_support_requests.sql), or the database is down.
        console.error("Could not store a support request:", error);
        return { ok: false, reason: "unavailable", message: "We could not send that just now." };
    }
}
