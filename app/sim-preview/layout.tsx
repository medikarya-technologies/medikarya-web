import type { ReactNode } from "react"
import { ClerkArea } from "@/components/auth/clerk-area"

// The dev previews draw the dashboard's own components, which read the account through Clerk, so this is a Clerk area (components/auth/clerk-area.tsx).
export default function SimPreviewLayout({ children }: { children: ReactNode }) {
  return <ClerkArea>{children}</ClerkArea>
}
