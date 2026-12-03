"use client"

import { AppWrapper } from "./ClientLayout"
// Loaded on every page so Chrome's one-time install offer is caught before the debrief card or sidebar button asks for it.
import "@/lib/install-app"

interface LayoutClientProps {
  children: React.ReactNode
}

export function LayoutClient({ children }: LayoutClientProps) {
  return <AppWrapper>{children}</AppWrapper>
}
