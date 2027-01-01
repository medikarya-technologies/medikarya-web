import type { ReactNode } from "react"
import { ClerkArea } from "@/components/auth/clerk-area"

// Checkout needs the signed-in account in the browser (the payment form and the plan), so this is a Clerk area (components/auth/clerk-area.tsx).
export default function CheckoutLayout({ children }: { children: ReactNode }) {
  return <ClerkArea>{children}</ClerkArea>
}
