"use client"

import { useMemo, type ReactNode } from "react"
import { useAuth } from "@clerk/nextjs"
import { AuthStateProvider } from "@/lib/auth-state"

// Inside a Clerk area, components that read useAuthState() get Clerk's own answer rather than the cookie hint.
export function ClerkAuthBridge({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, userId } = useAuth()
  const value = useMemo(() => ({ isLoaded, isSignedIn: !!isSignedIn, userId: userId ?? null }), [isLoaded, isSignedIn, userId])
  return <AuthStateProvider value={value}>{children}</AuthStateProvider>
}
