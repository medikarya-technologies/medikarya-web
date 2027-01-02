"use client"

import { useAuthState } from "@/lib/auth-state"
import { SupportForm } from "@/components/support/support-form"

// The public page loads no Clerk script, so whether someone is signed in comes from the cookie hint (lib/auth-state.tsx).
// Signed in, the form does not ask for an email; the server still decides, and asks for one if it finds none.
export function PublicSupport() {
    const { isLoaded, isSignedIn } = useAuthState()
    if (!isLoaded) return <div className="h-72" aria-hidden />
    return <SupportForm signedIn={isSignedIn} />
}
