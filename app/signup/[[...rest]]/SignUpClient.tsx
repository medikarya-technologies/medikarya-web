"use client"

import { SignUp } from "@clerk/nextjs"
import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useMounted } from "@/hooks/use-mounted"
import { consentMetadata } from "@/lib/legal-consent"
import { clerkFillElements, clerkFormElements, clerkVariables } from "@/lib/clerk-fill"
import { cn } from "@/lib/utils"
import { useScrollAnimation } from "@/lib/scroll-animation"

const CONSENT_KEY = "mk_signup_consent_at"

export default function SignUpClient() {
  const [legalConsentAt, setLegalConsentAt] = useState("")
  const { ref, isVisible } = useScrollAnimation()
  // Clerk's box is drawn once the page has loaded, so the server and the first browser render match (hooks/use-mounted.ts)
  const mounted = useMounted()
  const pathname = usePathname()
  // Clerk finishes a sign-up on its own sub-pages: /signup/sso-callback when Google sends the student back,
  // /signup/continue when /login hands a new Google account over, /signup/verify-email-address. Those are fresh page
  // loads, so the tick above is gone. Its box must still be drawn there, or the Google sign-in never completes and
  // the student is left on this card with nothing under the checkbox.
  const onClerkStep = !!pathname && pathname.startsWith("/signup/")

  // Keep the tick for this tab, so a student who comes back to /signup itself does not have to agree again.
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(CONSENT_KEY)
      if (saved) setLegalConsentAt(saved)
    } catch {}
  }, [])

  function onConsentChange(checked: boolean) {
    const at = checked ? new Date().toISOString() : ""
    setLegalConsentAt(at)
    try {
      if (at) sessionStorage.setItem(CONSENT_KEY, at)
      else sessionStorage.removeItem(CONSENT_KEY)
    } catch {}
  }

  const showSignUp = !!legalConsentAt || onClerkStep

  return (
    // The site's own light desk and white sheet (enc-* tokens, as on checkout and the dashboard), in place of a gradient,
    // a grid and a see-through card that no other page used.
    <main className="min-h-screen flex items-center justify-center bg-enc-desk p-4 text-enc-ink">

      <div className="relative mx-auto w-full max-w-sm sm:max-w-md lg:max-w-lg">
        <div
          ref={ref}
          className={cn(
            "relative overflow-hidden rounded-2xl border border-enc-line-strong bg-enc-sheet shadow-enc-sheet p-4 sm:p-6 md:p-8 lg:p-10 transition-all duration-1000 ease-out mx-auto my-auto",
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          )}
        >
          {/* Header */}
          <div className="text-center mb-6 sm:mb-8">
            {/* the logo leads back to the home page: this page had no way back */}
            <Link href="/" aria-label="MediKarya home" className="mx-auto mb-4 flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center">
              <img src="/medikarya.svg" width={40} height={40} alt="MediKarya Logo" className="h-full w-full object-contain" />
            </Link>
            <h1 className="text-xl sm:text-2xl font-bold text-enc-ink mb-2">Join MediKarya</h1>
            <p className="text-sm sm:text-base text-enc-ink-2">Practise real cases before you meet real patients</p>
          </div>

          {onClerkStep ? (
            <p className="mb-5 text-center text-xs leading-relaxed text-enc-ink-3">
              By continuing you confirm you are at least 18 and agree to the <Link href="/terms" className="underline">Terms of Service</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>.
            </p>
          ) : (
            <label className="mb-5 flex items-start gap-2.5 text-left text-xs leading-relaxed text-enc-ink-2">
              <input type="checkbox" className="mt-0.5 accent-brand-600" checked={!!legalConsentAt} onChange={(e) => onConsentChange(e.target.checked)} />
              <span>I confirm I am at least 18 years old. I have read and agree to the <Link href="/terms" className="underline">Terms of Service</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>. I agree that MediKarya may use the account information I provide to create and secure my account, and store my learning activity as explained in the Privacy Policy.</span>
            </label>
          )}

          {/* On /signup itself, account fields only appear after the privacy notice and agreement have been acknowledged. */}
          {showSignUp ? (mounted ? (
            <SignUp
              signInUrl="/login"
              fallbackRedirectUrl="/dashboard"
              signInFallbackRedirectUrl="/dashboard"
              unsafeMetadata={legalConsentAt ? consentMetadata(legalConsentAt, "signup") : undefined}
              appearance={{
                variables: clerkVariables,
                elements: {
                  ...clerkFormElements,
                  ...clerkFillElements,
                  headerTitle: "hidden",
                  headerSubtitle: "hidden",
                },
              }}
            />
          ) : (
            <div aria-hidden className="min-h-[420px]" />
          )) : <p className="text-center text-xs text-enc-ink-3">Check the box above to continue to account creation.</p>}
        </div>
      </div>
    </main>
  )
}
