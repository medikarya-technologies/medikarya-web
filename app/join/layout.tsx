import type { ReactNode } from "react"
import { ClerkArea } from "@/components/auth/clerk-area"

// A join link signs the visitor in (Clerk's pop-up) and then adds their pass, so this is a Clerk area (components/auth/clerk-area.tsx).
export default function JoinLayout({ children }: { children: ReactNode }) {
  return <ClerkArea>{children}</ClerkArea>
}
