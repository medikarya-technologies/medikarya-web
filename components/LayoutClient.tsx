"use client"

// Loaded on every page so Chrome's one-time install offer is caught before the debrief card or sidebar button asks for it.
import "@/lib/install-app"
// Also on every page: the first visit's source is read from document.referrer, which only the first page load has.
import "@/lib/first-visit-client"

interface LayoutClientProps {
  children: React.ReactNode
}

export function LayoutClient({ children }: LayoutClientProps) {
  return <>{children}</>
}
