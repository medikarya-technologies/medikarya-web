"use client"

import Link from "next/link"
import { SignIn } from "@clerk/nextjs"
import { useMounted } from "@/hooks/use-mounted"
import { clerkFillElements, clerkFormElements, clerkVariables } from "@/lib/clerk-fill"

export default function LoginClient() {
  // Clerk's box is drawn once the page has loaded, so the server and the first browser render match (hooks/use-mounted.ts)
  const mounted = useMounted()

  return (
    // The site's own light desk and white sheet (enc-* tokens, as on checkout and the dashboard), in place of a gradient,
    // a grid and a see-through card that no other page used.
    <main className="min-h-screen flex items-center justify-center bg-enc-desk p-4 text-enc-ink">

      <div className="relative mx-auto w-full max-w-sm sm:max-w-md lg:max-w-lg">
        <div
          className="relative overflow-hidden rounded-2xl border border-enc-line-strong bg-enc-sheet shadow-enc-sheet p-4 sm:p-6 md:p-8 lg:p-10 mx-auto my-auto animate-fade-in-up"
        >
          {/* Header */}
          <div className="text-center mb-6 sm:mb-8">
            {/* the logo leads back to the home page: this page had no way back */}
            <Link href="/" aria-label="MediKarya home" className="mx-auto mb-4 flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center">
              <img src="/medikarya.svg" width={40} height={40} alt="MediKarya Logo" className="h-full w-full object-contain" />
            </Link>
            <h1 className="text-xl sm:text-2xl font-bold text-enc-ink mb-2">Welcome back</h1>
            <p className="text-sm sm:text-base text-enc-ink-2">Sign in to pick up where you left off</p>
          </div>

          {/* Clerk SignIn Component */}
          {mounted ? (
            <SignIn
              signUpUrl="/signup"
              appearance={{
                variables: clerkVariables,
                // "Don't have an account? Sign up" in full, as sign-up has "Already have an account? Sign in" (the
                // question was hidden, leaving a lone "Sign up")
                elements: {
                  ...clerkFormElements,
                  ...clerkFillElements,
                  headerTitle: "hidden",
                  headerSubtitle: "hidden",
                },
              }}
              // fallback only: a ?redirect_url= (a checkout, the event desk) wins over it, and Clerk carries it on to
              // the sign-up page if they make an account instead
              fallbackRedirectUrl="/dashboard"
              signUpFallbackRedirectUrl="/dashboard"
            />
          ) : (
            <div aria-hidden className="min-h-[420px]" />
          )}
        </div>
      </div>
    </main>
  )
}
