"use client"

// The heart trace for the training pages, loaded after the page is on screen: it is a canvas animation and only a
// picture here, so the headline and the cards come first. Until it arrives its box is already the right size, with
// a still baseline, so nothing moves when it starts.

import dynamic from "next/dynamic"
import { cn } from "@/lib/utils"
import type { RhythmType } from "@/lib/simulation/case-schema"

const TelemetryMonitor = dynamic(() => import("@/components/cases/telemetry-monitor").then((m) => m.TelemetryMonitor), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center" aria-hidden>
      <div className="h-px w-full bg-enc-ecg/30" />
    </div>
  ),
})

export function LazyMonitor({ rhythm, rate, className }: { rhythm: RhythmType; rate: number; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <TelemetryMonitor rhythm={rhythm} rate={rate} className="h-full w-full" />
    </div>
  )
}
