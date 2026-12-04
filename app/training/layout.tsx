import type { Metadata } from "next"
import type { ReactNode } from "react"

// The training area: nursing practice and the skills assessment (lib/training/catalog.ts). Kept out of search until
// it has been shown to the first colleges and hospitals.
export const metadata: Metadata = {
  title: { default: "MediKarya Training", template: "%s | MediKarya Training" },
  robots: { index: false, follow: false },
}

export default function TrainingLayout({ children }: { children: ReactNode }) {
  return children
}
