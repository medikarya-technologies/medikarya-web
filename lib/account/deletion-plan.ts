// What deleting a student's account removes, and what it keeps (lib/account/delete-account.ts does it). Pure, so the
// list is tested (./__tests__/deletion-plan.test.ts) and a new table that holds a student's data is added here once.
//
// Removed: everything the student made or that is kept about them: attempts, case starts, profile, app sign-ins,
// assessment and event entries, pass-code joins, checkout attempts, the mail log, support requests, and free time
// granted to their email.
// Kept: payment records (subscriptions), which the law requires a business to keep for years (tax and accounting).
// Their reports of problems with a case stay, with their name taken off (user_id cleared), since the case fix needs them.
// Their id is added to email_optout, so nothing is ever mailed to it again.

export type DeletionStep =
  | { table: string; column: string; by: "userId" | "email"; action: "delete" }
  | { table: string; column: string; by: "userId"; action: "anonymise" };

export const DELETION_PLAN: readonly DeletionStep[] = [
  { table: "case_attempts", column: "user_id", by: "userId", action: "delete" },
  { table: "case_starts", column: "clerk_user_id", by: "userId", action: "delete" },
  { table: "app_users", column: "clerk_user_id", by: "userId", action: "delete" },
  { table: "pass_code_joins", column: "clerk_user_id", by: "userId", action: "delete" },
  { table: "assessment_batch_members", column: "clerk_user_id", by: "userId", action: "delete" },
  { table: "assessment_opens", column: "clerk_user_id", by: "userId", action: "delete" },
  { table: "assessment_candidates", column: "clerk_user_id", by: "userId", action: "delete" },
  { table: "event_feedback", column: "clerk_user_id", by: "userId", action: "delete" },
  { table: "event_prizes", column: "clerk_user_id", by: "userId", action: "delete" },
  { table: "subscription_checkout_attempts", column: "clerk_user_id", by: "userId", action: "delete" },
  { table: "student_mail_log", column: "student", by: "userId", action: "delete" },
  { table: "support_requests", column: "user_id", by: "userId", action: "delete" },
  { table: "plan_grants", column: "email", by: "email", action: "delete" },
  { table: "case_reports", column: "user_id", by: "userId", action: "anonymise" },
  // last, so a deletion that stops halfway can still find the email for plan_grants when it is tried again
  { table: "user_profiles", column: "clerk_user_id", by: "userId", action: "delete" },
];

/** Tables kept on purpose, for the record (and the test that every student table is in one list or the other). */
export const KEPT_TABLES = ["subscriptions", "email_optout"] as const;

/**
 * Whether a subscription in this Razorpay status could still charge the student, so it must be cancelled before the
 * account goes. "created" has no mandate yet; "cancelled", "completed" and "expired" have ended.
 */
export function stillCharges(status: string): boolean {
  return ["authenticated", "active", "pending", "halted", "paused"].includes(status);
}

/** A database error that only means the table was never created here (not every script has been run everywhere). */
export function isMissingTable(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return error.code === "42P01" || error.code === "PGRST205" || /does not exist|could not find the table/i.test(error.message ?? "");
}
