import { saveStudentProfile } from "@/lib/email/profile-server"
import { after } from "next/server"
import { auth, clerkClient } from "@clerk/nextjs/server"
import { redirect } from "next/navigation"
import { supabaseServer } from "@/lib/supabase/server"
import { UpgradeProvider } from "@/components/plans/upgrade-dialog"
import { AccountConsentCheck } from "@/components/privacy/account-consent-check"
import { FirstVisitSync } from "@/components/privacy/first-visit-sync"
import { HeardFromDialog } from "@/components/privacy/heard-from-dialog"
import { Suspense } from "react"
import { ClerkArea } from "@/components/auth/clerk-area"

// Always re-run server-side — never serve from Next.js router cache.
// Without this, client-side navigations (e.g. post-Clerk sign-in) can hit a
// cached layout, skipping the auth check.
export const dynamic = "force-dynamic"

/**
 * Safety net: make sure a user_profiles row exists for the signed-in user. The Clerk webhook normally
 * creates it, so the row is looked for first (a ~60 ms query) and Clerk's API (a ~300 ms call, ~1 s cold)
 * is only asked if the row or its email is missing. It runs after the response has been sent, so no dashboard page ever
 * waits for it; this used to be awaited before every dashboard page could start to render.
 */
async function ensureProfile(userId: string) {
    try {
        const { data: existing } = await supabaseServer.from("user_profiles").select("email").eq("clerk_user_id", userId).maybeSingle()
        if (existing?.email || !userId.startsWith("user_")) return

        const client = await clerkClient()
        const user = await client.users.getUser(userId)
        const primary = user.primaryEmailAddress
        await saveStudentProfile({
            clerk_user_id: userId,
            full_name: [user.firstName, user.lastName].filter(Boolean).join(" ") || null,
            email: primary?.verification?.status === "verified" ? primary.emailAddress : null,
            createdAt: user.createdAt,
        })
    } catch (err) {
        // Non-fatal: the student is already on the dashboard.
        console.error("[DashboardLayout] Failed to sync user_profile:", err)
    }
}

export default async function DashboardRootLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const { userId } = await auth()

    if (!userId) {
        redirect("/login")
    }

    after(() => ensureProfile(userId))

    // Every dashboard page (the library, a case, the home) can open the upgrade dialog without leaving it.
    // Accounts made without the sign-up page are asked once for the agreement it collects. FirstVisitSync saves where
    // the account came from, and HeardFromDialog asks once how they heard of us (lib/signup-source.ts).
    // The dashboard is a Clerk area: its pages read the account in the browser (components/auth/clerk-area.tsx).
    return (
        <ClerkArea>
            <UpgradeProvider>
                {children}
                <AccountConsentCheck />
                <FirstVisitSync />
                <Suspense fallback={null}>
                    <HeardFromDialog />
                </Suspense>
            </UpgradeProvider>
        </ClerkArea>
    )
}
