"use client"

import { useId, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useAuth, useUser } from "@clerk/nextjs"
import { ArrowLeft, Loader2, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"
import { loadCheckoutScript } from "@/components/payments/razorpay-checkout-button"
import { refreshPlan } from "@/components/plans/use-plan"
import { trackEvent } from "@/lib/clarity"
import { loginUrlFor } from "@/lib/auth-return"
import { trackMetaEvent } from "@/lib/meta-pixel"
import { PLAN_OFFERS, rupees } from "@/lib/plans/catalog"
import { CHECKOUT_COLOR, CHECKOUT_NAME, checkoutLogo } from "@/lib/payments/checkout-brand"

type Tier = "intern" | "resident"
type Period = "monthly" | "yearly"

const TIER_NAME: Record<Tier, string> = { intern: "Intern", resident: "Resident" }

export function CheckoutClient({ tier, period, backTo, returnTo }: {
  tier: Tier
  period: Period
  backTo: string
  returnTo: string
}) {
  const { isLoaded, isSignedIn } = useAuth()
  const { user } = useUser()
  const router = useRouter()
  const { toast } = useToast()
  const [couponCode, setCouponCode] = useState("")
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")
  const couponInputId = useId()

  const offer = PLAN_OFFERS[tier]
  const amount = period === "yearly" ? offer.yearly : offer.monthly
  const checkoutPlan = `${tier}_${period}`

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isLoaded || loading) return
    if (!isSignedIn) {
      // back to this checkout, same plan and period, once signed in
      router.push(loginUrlFor(window.location.pathname + window.location.search))
      return
    }

    setLoading(true)
    setErrorMessage("")
    try {
      await loadCheckoutScript()

      const res = await fetch("/api/payments/create-subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier, period, couponCode }),
      })
      const created = await res.json()
      if (!res.ok) {
        setErrorMessage(created.error ?? "Please check the details and try again.")
        return
      }

      const checkout = new window.Razorpay({
        key: created.key_id,
        subscription_id: created.subscription_id,
        name: CHECKOUT_NAME,
        image: checkoutLogo(),
        prefill: { name: user?.fullName ?? undefined, email: user?.primaryEmailAddress?.emailAddress ?? undefined },
        description: `${TIER_NAME[tier]} plan, billed ${period === "yearly" ? "yearly" : "monthly"}`,
        handler: async (response: { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string }) => {
          try {
            const verifyRes = await fetch("/api/payments/verify-subscription", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(response),
            })
            const result = await verifyRes.json()
            if (!verifyRes.ok || !result.verified) {
              toast({
                title: "Payment could not be verified",
                description: `Contact support with this payment id: ${response.razorpay_payment_id}`,
                variant: "destructive",
              })
              return
            }
            trackEvent("Subscribed", { checkout_plan: checkoutPlan })
            // Only a verified payment with the amount Razorpay really collected (after any coupon). A zero or unknown
            // amount sends nothing rather than a guess. Keyed by the payment, so it is counted once.
            const paid = result.paid as { amount: number; currency: string } | null | undefined
            if (paid && paid.amount > 0) {
              trackMetaEvent("Purchase", response.razorpay_payment_id, { value: paid.amount, currency: paid.currency, content_name: checkoutPlan })
            }
            await refreshPlan()
            toast({
              title: user?.firstName ? `Hi ${user.firstName}, thank you for subscribing!` : "Thank you for subscribing to MediKarya!",
              description: result.saved
                ? `Your ${TIER_NAME[tier]} plan is active. We're glad you're here.`
                : `Your payment is confirmed. We're finishing setup of your ${TIER_NAME[tier]} plan now.`,
            })
            router.push(returnTo)
            router.refresh()
          } catch {
            toast({
              title: "Payment could not be verified",
              description: `Contact support with this payment id: ${response.razorpay_payment_id}`,
              variant: "destructive",
            })
          }
        },
        modal: {
          ondismiss: () => {
            trackEvent("Checkout_Closed", { checkout_plan: checkoutPlan })
            void fetch("/api/payments/checkout-attempt", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ subscriptionId: created.subscription_id, outcome: "abandoned" }),
            }).catch((error) => console.error("Could not record closed subscription checkout:", error))
            toast({ title: "Checkout closed", description: "You have not been charged." })
          },
        },
        theme: { color: CHECKOUT_COLOR },
      })

      checkout.on("payment.failed", (response) => {
        trackEvent("Payment_Failed", { checkout_plan: checkoutPlan })
        const rawFailureCode = (response.error as { code?: unknown }).code
        const failureCode = typeof rawFailureCode === "string" ? rawFailureCode : null
        void fetch("/api/payments/checkout-attempt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subscriptionId: created.subscription_id,
            outcome: "failed",
            failureCode,
            failureDescription: response.error.description,
          }),
        }).catch((error) => console.error("Could not record failed subscription checkout:", error))
        toast({ title: "Payment failed", description: response.error.description, variant: "destructive" })
      })
      trackEvent("Checkout_Opened", { checkout_plan: checkoutPlan })
      checkout.open()
      // After open() has put Razorpay's window up, keyed by this checkout's subscription. The list price: a coupon's
      // discount is only known once paid.
      trackMetaEvent("InitiateCheckout", created.subscription_id, { value: amount, currency: "INR", content_name: checkoutPlan })
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Please try again in a moment.")
    } finally {
      setLoading(false)
    }
  }

  // Light, in the site's own colours (the enc-* tokens the home page and dashboard use). It was a dark page of its own,
  // so a student coming from the light site or dashboard landed somewhere that looked like another product.
  return (
    <main className="min-h-dvh bg-enc-desk px-4 py-8 text-enc-ink sm:py-14">
      <div className="mx-auto max-w-lg">
        <header className="mb-8 flex items-center justify-between">
          <Link href={backTo} className="inline-flex items-center gap-2 rounded-md text-sm font-medium text-enc-ink-2 transition-colors hover:text-enc-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back
          </Link>
          <div className="inline-flex items-center gap-2">
            <img src="/medikarya.svg" width={24} height={24} alt="" className="h-6 w-6" />
            <span className="font-semibold text-enc-ink">MediKarya</span>
          </div>
        </header>

        <section className="rounded-2xl border border-enc-line-strong bg-enc-sheet p-5 shadow-enc-sheet sm:p-7">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-enc-ink">Checkout</h1>
            <p className="mt-2 text-sm text-enc-ink-2">Review your plan and enter a coupon code if you have one.</p>
          </div>

          <div className="mb-6 flex items-center justify-between gap-4 border-y border-enc-line py-4">
            <div>
              <p className="font-semibold text-enc-ink">{TIER_NAME[tier]} plan</p>
              <p className="mt-0.5 text-sm text-enc-ink-3">Billed {period}</p>
            </div>
            <p className="text-right text-lg font-bold text-enc-ink">
              {rupees(amount)}<span className="ml-1 text-sm font-normal text-enc-ink-3">/{period === "yearly" ? "yr" : "mo"}</span>
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <label htmlFor={couponInputId} className="text-sm font-medium text-enc-ink">Coupon code <span className="font-normal text-enc-ink-3">(optional)</span></label>
              <Input
                id={couponInputId}
                value={couponCode}
                onChange={(event) => {
                  setCouponCode(event.target.value)
                  setErrorMessage("")
                }}
                placeholder="Enter coupon code"
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                disabled={loading}
                aria-invalid={Boolean(errorMessage)}
                aria-describedby={errorMessage ? `${couponInputId}-error` : `${couponInputId}-hint`}
                className="h-11 border-enc-line-strong bg-enc-sheet text-enc-ink placeholder:text-enc-ink-3 focus-visible:border-brand-500 focus-visible:ring-brand-200"
              />
              <p id={`${couponInputId}-hint`} className="text-xs text-enc-ink-3">Leave blank to continue at the regular price.</p>
              {errorMessage && <p id={`${couponInputId}-error`} role="alert" className="text-sm font-medium text-destructive">{errorMessage}</p>}
            </div>

            <Button type="submit" disabled={loading} className="h-11 w-full rounded-lg bg-brand-600 text-sm font-semibold text-white hover:bg-brand-700 focus-visible:ring-brand-400">
              {loading && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
              Continue to secure payment
            </Button>
          </form>

          <p className="mt-5 text-center text-xs leading-relaxed text-enc-ink-3">
            <ShieldCheck aria-hidden="true" className="mr-1 inline size-3.5 -translate-y-px text-brand-600" />
            Payment is processed securely by Razorpay. The plan renews automatically; you can cancel any time.
          </p>
        </section>
      </div>
    </main>
  )
}
