import { createHmac, timingSafeEqual } from "node:crypto"

// Unsubscribe links for student emails. The link carries the account id and a signature of it, so nobody can
// unsubscribe someone else by changing the id, and the student needs no sign-in to stop the emails.
//
// The signature is keyed on the server's Supabase secret. Keep the original purpose so older weekly links still work.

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
