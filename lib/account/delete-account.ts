import "server-only";

import { clerkClient } from "@clerk/nextjs/server";
import { optOut } from "@/lib/email/optout-server";
import { getRazorpay } from "@/lib/razorpay";
import { supabaseServer } from "@/lib/supabase/server";
import { DELETION_PLAN, isMissingTable, stillCharges } from "./deletion-plan";

// Deleting a student's account, one way for the website and the app:
//   - the app's "Delete account" (app/api/app/delete-account) calls deleteAccount: all three steps;
//   - Clerk's own "Delete account" in the website's account settings deletes the sign-in first, and its user.deleted
//     webhook (app/api/clerk-webhook) then calls deleteStudentRecords for the rest.
// Each step can be run again safely, so a deletion that stops halfway is finished by trying again.

/**
 * Stops every subscription that could still charge the student, at once (with no account left, there is no plan to
 * run out). Throws when Razorpay cannot be reached, so the account is never deleted while a mandate could still charge.
 */
export async function cancelSubscriptions(userId: string): Promise<void> {
  const { data, error } = await supabaseServer.from("subscriptions").select("razorpay_subscription_id, status").eq("clerk_user_id", userId);
  if (error && !isMissingTable(error)) throw error;
  const live = ((data ?? []) as { razorpay_subscription_id: string; status: string }[]).filter((s) => stillCharges(s.status));
  if (live.length === 0) return;

  const razorpay = getRazorpay();
  if (!razorpay) throw new Error("Payments are not configured, so a subscription cannot be cancelled");
  for (const sub of live) {
    try {
      await razorpay.subscriptions.cancel(sub.razorpay_subscription_id, false);
    } catch (e) {
      // 400: Razorpay will not cancel it because it has already ended there (Autopay removed in the UPI app, say).
      if ((e as { statusCode?: number })?.statusCode !== 400) throw e;
      console.warn("Subscription not cancellable at Razorpay, treated as ended:", sub.razorpay_subscription_id);
    }
    const now = new Date().toISOString();
    await supabaseServer.from("subscriptions").update({ cancel_at: now, updated_at: now }).eq("razorpay_subscription_id", sub.razorpay_subscription_id);
  }
}

/** Removes the student's data (lib/account/deletion-plan.ts says what and why). Throws if any of it could not go. */
export async function deleteStudentRecords(userId: string, knownEmail?: string | null): Promise<void> {
  const { data: profile } = await supabaseServer.from("user_profiles").select("email").eq("clerk_user_id", userId).maybeSingle();
  const email = (knownEmail ?? (profile as { email?: string | null } | null)?.email ?? "").trim().toLowerCase() || null;

  const failed: string[] = [];
  for (const step of DELETION_PLAN) {
    const value = step.by === "email" ? email : userId;
    if (!value) continue;
    const query =
      step.action === "anonymise"
        ? supabaseServer.from(step.table).update({ [step.column]: null }).eq(step.column, value)
        : supabaseServer.from(step.table).delete().eq(step.column, value);
    const { error } = await query;
    if (error && !isMissingTable(error)) {
      console.error(`Account deletion: ${step.table} failed:`, error);
      failed.push(step.table);
    }
  }
  // Never mail this account again, even if something above has to be tried again.
  await optOut(userId).catch((e) => console.error("Account deletion: opt-out failed:", e));
  if (failed.length) throw new Error(`Could not remove data from ${failed.join(", ")}`);
}

/** The whole deletion, for the signed-in student: subscriptions stopped, data removed, then the sign-in itself. */
export async function deleteAccount(userId: string): Promise<void> {
  const client = await clerkClient();
  const user = await client.users.getUser(userId).catch(() => null);
  const email = user?.emailAddresses?.[0]?.emailAddress ?? null;
  await cancelSubscriptions(userId);
  await deleteStudentRecords(userId, email);
  await client.users.deleteUser(userId);
}
