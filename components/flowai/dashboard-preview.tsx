"use client"

// Serve the cover locally so ad blockers cannot strip a third-party YouTube thumbnail.

import { useState } from "react"
import Image from "next/image"
import { cn } from "@/lib/utils"
import { useScrollAnimation } from "@/lib/scroll-animation"
import { Play } from "lucide-react"
import { Eyebrow } from "@/components/cases/encounter-ui"

const VIDEO_ID = "7NX1UnuL_UQ"

export function DashboardPreview() {
  const [isPlaying, setIsPlaying] = useState(false)
  const { ref, isVisible } = useScrollAnimation(0.15)

  return (
    <section id="video-demo" className="relative overflow-hidden bg-enc-sheet py-20 sm:py-28" ref={ref}>
      {/* A quiet texture, not a light show: one line grid, tinted brand-blue the way the old page's was (its own
          grid was plain grey, but sat under a blue-tinted glow that read, together, as "blue lines"), faded top
          and bottom, no motion. */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-[0.4]"
        style={{
          backgroundImage: "linear-gradient(to right, var(--brand-300) 1px, transparent 1px), linear-gradient(to bottom, var(--brand-300) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          maskImage: "linear-gradient(to bottom, transparent, black 15%, black 85%, transparent)",
          WebkitMaskImage: "linear-gradient(to bottom, transparent, black 15%, black 85%, transparent)",
        }}
      />

      <div className={cn("relative mx-auto max-w-3xl px-4 text-center transition-all duration-700 ease-out", isVisible ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0")}>
        <Eyebrow className="text-brand-600">3 min 29 sec</Eyebrow>
        <h2 className="mt-3 text-3xl font-bold tracking-tight text-enc-ink sm:text-4xl">Watch a case, start to finish</h2>
        <p className="mt-4 text-lg leading-relaxed text-enc-ink-2">Follow the patient conversation, examination, tests, diagnosis and debrief, with each step explained.</p>
      </div>

      <div className={cn("relative mx-auto mt-12 max-w-4xl px-4 transition-all duration-700 ease-out", isVisible ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0")} style={{ transitionDelay: isVisible ? "120ms" : "0ms" }}>
        {/* One soft, still glow behind the frame — depth without a mouse-tracked spotlight. */}
        <div aria-hidden className="absolute inset-x-10 -inset-y-6 -z-10 rounded-[3rem] bg-brand-400/20 opacity-60 blur-3xl" />

        <button
          type="button"
          onClick={() => setIsPlaying(true)}
          disabled={isPlaying}
          aria-label="Play the demo video"
          className="group relative block aspect-video w-full overflow-hidden rounded-[1.75rem] border border-enc-line bg-slate-900 shadow-xl shadow-slate-900/10"
        >
          {isPlaying ? (
            <iframe
              className="h-full w-full"
              src={`https://www.youtube.com/embed/${VIDEO_ID}?autoplay=1`}
              title="MediKarya: an interactive clinical case walkthrough"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <>
              <Image src="/demo-thumbnail-2026-12.png" alt="" fill sizes="(max-width: 768px) 100vw, 820px" quality={85} className="object-cover transition-transform duration-700 group-hover:scale-105" />
              {/* The cover is pale, so only a breath of shade: enough to lift the play button, not enough to turn it grey. */}
              <div className="absolute inset-0 bg-slate-900/5 transition-colors group-hover:bg-transparent" />
              {/* Keep the play button clear of the headline and badge on the cover. */}
              <span className="absolute bottom-4 right-4 flex items-center gap-2.5 rounded-full bg-white/95 py-2 pr-4 pl-2 shadow-lg transition-transform group-hover:scale-105 sm:bottom-5 sm:right-5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600">
                  <Play className="ml-0.5 h-4 w-4 fill-white text-white" />
                </span>
                <span className="text-[14px] font-semibold text-enc-ink">Watch the demo</span>
              </span>
            </>
          )}
        </button>
      </div>
    </section>
  )
}
