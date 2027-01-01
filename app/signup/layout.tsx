import type { ReactNode } from "react"
import { ClerkArea } from "@/components/auth/clerk-area"

// Clerk's sign-up box is drawn here, so this is a Clerk area (components/auth/clerk-area.tsx).
export default function SignupLayout({ children }: { children: ReactNode }) {
  return <ClerkArea>{children}</ClerkArea>
}
