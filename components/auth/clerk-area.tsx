import type { ReactNode } from "react"
import { preconnect } from "react-dom"
import { ClerkProvider } from "@clerk/nextjs"
import { ClerkAuthBridge } from "@/components/auth/clerk-auth-bridge"
import { GuestPlayClaim } from "@/components/library/guest-play-claim"
import { ConsentedAnalyticsIdentity } from "@/components/privacy/analytics-identity"

// Clerk's script (about 215 KB from clerk.medikarya.in) loads only inside a Clerk area: the layouts of the pages that
// sign someone in or need the account in the browser (dashboard, login, signup, checkout, join links, the training
// invite, the dev previews). Public pages go without it and read the signed-in hint instead (lib/auth-state.tsx);
// the server still checks the account everywhere (middleware.ts, auth()).
//
// Two jobs that need the account ride along, since every sign-in and sign-up lands in an area (the dashboard, or a
// checkout or join link): bringing a guest's /try plays into the account, and, after the cookie banner's yes, marking
// an admin's browser as ours and sending the sign-up event.

// Clerk's publishable key is "pk_<env>_" + base64 of its frontend host followed by "$" (clerk.medikarya.in in production).
function clerkFrontendOrigin(): string | null {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  const encoded = key?.split("_")[2]
  if (!encoded) return null
  try {
    const host = Buffer.from(encoded, "base64").toString("utf8").replace(/\$$/, "")
    return /^[a-z0-9.-]+$/i.test(host) ? `https://${host}` : null
  } catch {
    return null
  }
}

export function ClerkArea({ children }: { children: ReactNode }) {
  // Opens the connection to Clerk while the page is still arriving (was a <link> in the root layout, on every page).
  const origin = clerkFrontendOrigin()
  if (origin) preconnect(origin)

  return (
    <ClerkProvider>
      <ClerkAuthBridge>{children}</ClerkAuthBridge>
      <GuestPlayClaim />
      <ConsentedAnalyticsIdentity />
    </ClerkProvider>
  )
}
