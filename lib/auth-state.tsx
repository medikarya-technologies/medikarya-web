"use client"

// Who is signed in, for components that appear both on public pages (no Clerk script) and inside the Clerk areas
// (components/auth/clerk-area.tsx). Inside an area, Clerk's own answer arrives through AuthStateProvider; elsewhere the
// answer is the cookie hint (lib/auth-hint.ts), known only after the first render, as Clerk's is.
// This file must not import "@clerk/nextjs": the public pages that use it would pull Clerk back into their bundle.

import { createContext, useContext, useEffect, useState } from "react"
import { signedInHint } from "@/lib/auth-hint"
import { DEV_USER_COOKIE } from "@/lib/dev/dev-user"

export interface AuthState {
  isLoaded: boolean
  isSignedIn: boolean
  /** Only inside a Clerk area; the cookie hint does not know who. */
  userId: string | null
}

const AuthStateContext = createContext<AuthState | null>(null)
export const AuthStateProvider = AuthStateContext.Provider

const NOT_LOADED: AuthState = { isLoaded: false, isSignedIn: false, userId: null }

// Set by next.config.mjs in test mode only, where the dummy user's cookie stands in for Clerk's.
const TEST_MODE = process.env.MEDIKARYA_TEST_LOGIN_CLIENT === "1"

export function useAuthState(): AuthState {
  const fromClerk = useContext(AuthStateContext)
  const [hint, setHint] = useState<AuthState>(NOT_LOADED)

  useEffect(() => {
    if (fromClerk) return
    const isSignedIn = signedInHint(document.cookie, { testUserCookie: TEST_MODE ? DEV_USER_COOKIE : undefined })
    setHint({ isLoaded: true, isSignedIn, userId: null })
  }, [fromClerk])

  return fromClerk ?? hint
}
