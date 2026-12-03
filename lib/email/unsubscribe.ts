import { createHmac, timingSafeEqual } from "node:crypto"

// Unsubscribe links for the weekly case email. The link carries the account id and a signature of it, so nobody can
// unsubscribe someone else by changing the id, and the student needs no sign-in to stop the emails.
//
// The signature is keyed on the server's Supabase secret, which the sending script (run from the owner's laptop with
// .env.local) and the site both have, so no new secret is needed. Rotating that key breaks old links; the page then
// says to email privacy@ instead. marketing/outreach/weekly-case.mjs computes the same token: keep the two in step.

const PURPOSE = "weekly-case-email:"

export function unsubscribeToken(userId: string, secret: string): string {
  return createHmac("sha256", secret).update(PURPOSE + userId).digest("base64url").slice(0, 24)
}

export function isValidUnsubscribe(userId: string | undefined, token: string | undefined, secret: string | undefined): boolean {
  if (!userId || !token || !secret || !userId.startsWith("user_") || userId.length > 64) return false
  const want = Buffer.from(unsubscribeToken(userId, secret))
  const got = Buffer.from(token)
  return got.length === want.length && timingSafeEqual(got, want)
}
