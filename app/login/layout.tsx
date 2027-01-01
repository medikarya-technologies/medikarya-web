import type { ReactNode } from "react"
import { ClerkArea } from "@/components/auth/clerk-area"

// Clerk's sign-in box is drawn here, so this is a Clerk area (components/auth/clerk-area.tsx).
export default function LoginLayout({ children }: { children: ReactNode }) {
  return <ClerkArea>{children}</ClerkArea>
}
