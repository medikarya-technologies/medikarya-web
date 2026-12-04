// The first-plan discount: one place for its code, its Razorpay offer and its last day, so the home page banner, the
// pricing section and checkout all stop on the same day. For a new offer, create it in the Razorpay Dashboard and
// change these four values; nothing else needs touching.

export const FIRST_PLAN_OFFER = {
  code: "MEDIKARYA10",
  razorpayOfferId: "offer_Twbq5iwNC8NqBp",
  /** The end of the offer's last day, India time. */
  endsAt: "2026-11-14T23:59:59+05:30",
  endsLabel: "14 Nov 2026",
} as const

/** Whether the offer can still be shown and used. */
export function offerOpen(now: Date = new Date()): boolean {
  return now.getTime() <= Date.parse(FIRST_PLAN_OFFER.endsAt)
}
