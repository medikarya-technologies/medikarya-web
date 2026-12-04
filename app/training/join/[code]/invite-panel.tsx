"use client"

// The part of an invite that changes: sign in (or sign up) and come back here, tap Join, and go on to the assessment.
// Signing in happens in a pop-up, so the candidate never loses the link they were sent.

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { SignInButton, SignUpButton, useClerk } from "@clerk/nextjs"
import { ArrowRight, CircleCheck, Loader2 } from "lucide-react"
import { ASSESS_BUTTON } from "@/components/training/training-shell"
import { cn } from "@/lib/utils"
import { useMounted } from "@/hooks/use-mounted"
import { joinBatchAction } from "./actions"

interface Props {
  code: string
  org: string
  role: "nurse" | "doctor"
  joined: boolean
  signedIn: boolean
  email: string | null
}

const BIG = cn(ASSESS_BUTTON, "w-full")

export function InvitePanel({ code, org, role, joined, signedIn, email }: Props) {
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const router = useRouter()
  const { signOut } = useClerk()
  // Clerk's buttons are drawn once the page has loaded, so the server and the first browser render match
  const mounted = useMounted()
  const here = `/training/join/${code}`
  const assessment = `/training/assess/${role}`

  const join = () =>
    start(async () => {
      setError(null)
      const r = await joinBatchAction(code)
      if (r.ok) router.push(`/training/assess/${r.role}`)
      else setError(r.error)
    })

  if (joined) {
    return (
      <div>
        <p className="flex items-start gap-3 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-[15px] leading-relaxed">
          <CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
          <span>
            <strong>You have joined.</strong> {org} will see your scorecard when you finish.
          </span>
        </p>
        <Link href={assessment} className={cn(BIG, "mt-4")}>
          Go to your assessment <ArrowRight className="h-4 w-4" />
        </Link>
        {email && <p className="mt-3 text-center text-[13px] text-enc-ink-3">Signed in as {email}</p>}
      </div>
    )
  }

  if (!signedIn) {
    return (
      <div>
        {mounted ? (
          <SignInButton mode="modal" forceRedirectUrl={here} signUpForceRedirectUrl={here}>
            <button type="button" className={BIG}>
              Sign in to join
            </button>
          </SignInButton>
        ) : (
          <button type="button" className={BIG} disabled>
            Sign in to join
          </button>
        )}
        <div className="mt-3 text-center text-[14px] text-enc-ink-2">
          New here?{" "}
          {mounted ? (
            <SignUpButton mode="modal" forceRedirectUrl={here} signInForceRedirectUrl={here}>
              <button type="button" className="font-semibold text-amber-400 hover:underline">
                Create a free account
              </button>
            </SignUpButton>
          ) : (
            <span className="font-semibold text-amber-400">Create a free account</span>
          )}
        </div>
        <p className="mt-4 text-center text-[13px] leading-relaxed text-enc-ink-3">Any email works, including Google. You come straight back here.</p>
      </div>
    )
  }

  return (
    <div>
      <button type="button" className={BIG} disabled={pending} onClick={join}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Join and go to the assessment
      </button>
      {error && <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-[14px] text-red-200">{error}</p>}
      <p className="mt-3 text-center text-[13px] text-enc-ink-3">
        {email ? `Joining as ${email}. ` : ""}
        <button type="button" className="font-medium text-enc-ink-2 underline-offset-2 hover:underline" onClick={() => void signOut({ redirectUrl: here })}>
          Use a different account
        </button>
      </p>
    </div>
  )
}
