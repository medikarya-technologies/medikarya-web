"use client"

import type { ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useAuthState } from "@/lib/auth-state"
import { Button } from "@/components/ui/button"
import { loginUrlFor } from "@/lib/auth-return"

type Tier = "intern" | "resident"
type Period = "monthly" | "yearly"

interface SubscribeButtonProps {
  tier: Tier
  period: Period
  className?: string
  children: ReactNode
  /** Closes an in-app upgrade dialog before navigating to the full checkout page. */
  onCheckoutNavigate?: () => void
}

export function SubscribeButton({ tier, period, className, children, onCheckoutNavigate }: SubscribeButtonProps) {
  // Clerk's answer in the dashboard, the cookie hint on the home page's pricing. A stale hint only sends someone to
  // checkout, which asks them to log in.
  const { isLoaded, isSignedIn } = useAuthState()
  const router = useRouter()
  const pathname = usePathname()

  const handleClick = () => {
    if (!isLoaded) return

    const backTo = pathname === "/" ? "/#pricing" : pathname || "/"
    const returnTo = pathname?.startsWith("/dashboard") ? pathname : "/dashboard"
    const params = new URLSearchParams({ tier, period, backTo, returnTo })
    const checkoutUrl = `/checkout?${params.toString()}`
    onCheckoutNavigate?.()
    // Signed out: sign in (or sign up) first, then straight on to this plan's checkout
    router.push(isSignedIn ? checkoutUrl : loginUrlFor(checkoutUrl))
  }

  return (
    <Button type="button" onClick={handleClick} className={className}>
      {children}
    </Button>
  )
}
