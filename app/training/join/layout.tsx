import type { ReactNode } from "react"
import { ClerkArea } from "@/components/auth/clerk-area"

// A hiring invite signs the candidate in (Clerk's pop-up) and then joins the batch, so this is a Clerk area (components/auth/clerk-area.tsx).
export default function TrainingJoinLayout({ children }: { children: ReactNode }) {
  return <ClerkArea>{children}</ClerkArea>
}
