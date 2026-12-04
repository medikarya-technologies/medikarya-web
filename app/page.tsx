import type { Metadata } from "next"
import Link from "next/link"
import { Navbar } from "@/components/flowai/navbar"
import { Hero } from "@/components/flowai/hero"
import { MarqueeStrip } from "@/components/flowai/marquee-strip"
// Plain imports, not next/dynamic: every section is server-rendered and its code loads at once anyway, and a
// dynamic() section arrives as a hidden streamed block that only shows after JavaScript runs, so crawlers and link
// previews reading the HTML missed most of the page (story, pilot, pricing, footer links).
import StorySection from "@/components/flowai/sections/story-section"
import DeteriorationSection from "@/components/flowai/sections/deterioration-section"
import DebriefSection from "@/components/flowai/sections/debrief-section"
import { DashboardPreview } from "@/components/flowai/dashboard-preview"
import PilotProofSection from "@/components/flowai/sections/pilot-proof-section"
import ContributeSection from "@/components/flowai/sections/contribute-section"
import PricingSection from "@/components/flowai/sections/pricing-section"
import FinalCtaSection from "@/components/flowai/sections/final-cta-section"
import { Footer } from "@/components/flowai/footer"
import { pageMetadata } from "@/lib/seo/site"
import { FIRST_PLAN_OFFER, offerOpen } from "@/lib/plans/offer"

// Section lineup — 8 chapters below the hero.
// Removed: TheoryTransition, PatientReveal, Workflow, SocialProof, FeaturesBento, FAQ,
//          WhatItIsSection (folded into StorySection as its 2nd moment).
// StorySection: two numbered "moments" (rounds.co's own 01/02 device), real short copy beside one real,
// compact UI fragment each — not a decorative illustration (removed: pulse-figure.tsx tried that and the
// dots rendered oversized/scattered, and it was never actually what the reference page was showing anyway).
// DebriefSection picks the SAME numbered sequence back up as 03/04 (Moment now shared, components/flowai/
// moment.tsx) after DeteriorationSection's dark, un-numbered interruption — 03 is the debrief panel, 04 is a
// real ReinforcementCard (a real question from lib/simulation/reinforcement.ts's own authored bank), so the
// loop the earlier Story section only opens (history, investigate) now visibly closes as part of the same
// visual system, not a differently-styled section that happens to follow it.
// Reordered this round: Video now sits right after Debrief (04 Reinforce), then PilotProofSection, then
// ReviewsSection, then Pricing — was Pilot -> Reviews -> Video -> Pricing before. Both Pilot and Reviews were
// also rebuilt this round ("they look too artificial... no feel of themselves") away from generic centered-
// testimonial/card-grid templates toward the same real-artifact language the rest of the page uses; see each
// file's own comment.
// Tone sequence re-derived a 6th time for the reorder: Hero(Sheet) -> Story(Tinted) -> Deterioration(Dark) ->
// Debrief(Tinted) -> Video(Sheet, unchanged) -> Pilot(now Tinted, was Sheet) -> Reviews(now Sheet, was Tinted)
// -> Pricing(Dark) -> FinalCTA(Tinted) -> Footer(Console). Zero adjacent repeats.
// MarqueeStrip: a thin, non-lazy, non-"use client" auto-scrolling seam — not a content chapter, so it's outside
// the Light/Tinted/Dark/Console rotation entirely and doesn't need re-deriving that sequence itself. Placed
// twice: right after Hero (previews the page's own real narrative beats before Story tells them), and now
// between Reviews and Pricing (was between Reviews and Video) — the breathing pause right before the decision
// point, an even more natural spot than before. Each instance gets different real content.
// Round 2 of the design review (2026-10-31): ReviewsSection folded into PilotProofSection (the survey answers now sit
// under the student's quote, so the pilot is told once); ContributeSection made compact (the details live on
// /contribute). Tone sequence now: ... Video(Sheet) -> Pilot(Tinted) -> Contribute(Desk) -> Pricing(Dark) -> ...
// getCases() no longer called — FeaturesBento (the only consumer) is removed.

const JOURNEY_ITEMS = ["History", "Investigate", "Deteriorate", "Debrief", "Reinforce"]
const SKILL_ITEMS = ["History taking", "Investigations", "Clinical reasoning", "Diagnosis", "Management", "Nothing here is staged"]

export const metadata: Metadata = pageMetadata({
  path: "/",
  title: "MediKarya: AI Patient Simulation for Medical Students",
  absoluteTitle: true,
  description: "Practise clinical cases on a live patient: take the history, order tests, rank your differential and see exactly where your reasoning held up. Built for MBBS students in India.",
  imageAlt: "MediKarya: practise clinical decisions before they become real",
})

export default function Page() {
  return (
    <main className="min-h-dvh bg-enc-desk">
      <Navbar />
      {/* only while the offer is open (lib/plans/offer.ts) */}
      {offerOpen() && (
        <aside aria-label="First-time subscriber offer" className="bg-brand-900 px-4 py-2.5 text-white">
          <p className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-[13px] sm:text-sm">
            <span className="font-semibold">New to MediKarya? Get 10% off your first paid plan.</span>
            <span className="text-white/75">Use</span>
            <code className="rounded-md border border-white/20 bg-white/10 px-2 py-0.5 font-mono font-bold tracking-wide text-white">{FIRST_PLAN_OFFER.code}</code>
            <span className="text-white/75">on UPI · ends {FIRST_PLAN_OFFER.endsLabel}.</span>
            <Link href="#pricing" className="rounded-sm font-semibold text-brand-100 underline underline-offset-2 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              Explore plans
            </Link>
          </p>
        </aside>
      )}
      <Hero />
      <MarqueeStrip items={JOURNEY_ITEMS} />

      <StorySection />
      <DeteriorationSection />
      <DebriefSection />
      <DashboardPreview />
      <PilotProofSection />
      <ContributeSection />
      <MarqueeStrip items={SKILL_ITEMS} />
      <PricingSection />
      <FinalCtaSection />
      <Footer />
    </main>
  )
}
