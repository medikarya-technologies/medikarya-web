import Link from "next/link"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { scoreBand } from "@/lib/library/case-library"

// The frame of the training pages (/training). Built from the same surfaces as the MBBS site (the `--color-enc-*`
// tokens in app/globals.css), so it is plainly MediKarya, but each part has a character of its own, because the
// people differ:
//   - nursing   calm and plain: a soft teal wash, round shapes, few words. A nurse on a shift wants the patient and
//               the next step, not a dashboard.
//   - assess    an exam hall: always dark (the `dark` class re-scopes every enc token, see globals.css), amber for
//               what counts, numbered rounds and a clock. It should feel like it matters, because it does.
//   - home      the two doors, side by side.
//   - report    a printed scorecard for an employer: light, no menu.
// The bedside itself takes the whole screen and is not drawn inside any of these.

export type TrainingSection = "nursing" | "assess"
export type TrainingTheme = "home" | "nursing" | "assess" | "report"

const NAV: Array<{ id: TrainingSection; label: string; short: string; href: string }> = [
  { id: "nursing", label: "Nursing practice", short: "Nursing", href: "/training/nursing" },
  { id: "assess", label: "Skills assessment", short: "Assessment", href: "/training/assess" },
]

const TAG: Record<TrainingTheme, { text: string; className: string }> = {
  home: { text: "Training", className: "bg-brand-50 text-brand-700" },
  nursing: { text: "Nursing", className: "bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300" },
  assess: { text: "Assessment", className: "bg-amber-400/15 text-amber-300" },
  report: { text: "Scorecard", className: "bg-enc-console text-enc-ink-2" },
}

// `tag` replaces the theme's word in the header, for a page that shares a look but is not what the word says
export function TrainingShell({ children, theme = "home", active, wide, tag }: { children: ReactNode; theme?: TrainingTheme; active?: TrainingSection; wide?: boolean; tag?: string }) {
  const bare = theme === "report"
  // the nursing pages are one calm column; the others have cards side by side
  const width = wide ? "max-w-6xl" : theme === "nursing" ? "max-w-3xl" : "max-w-5xl"
  return (
    <div className={cn(theme === "assess" && "dark")}>
      <div className="relative min-h-screen overflow-x-clip bg-enc-desk text-enc-ink">
        {/* the part's own light: a soft teal morning for nursing, the hall's amber glow and a faint grid for the assessment */}
        {theme === "nursing" && <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-teal-100/70 to-transparent dark:from-teal-950/40" />}
        {theme === "assess" && (
          <>
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[28rem] bg-[radial-gradient(60%_100%_at_50%_0%,rgba(251,191,36,0.13),transparent)]" />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-[0.05] [background-image:linear-gradient(rgba(255,255,255,1)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,1)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:linear-gradient(to_bottom,black,transparent_70%)]"
            />
          </>
        )}

        <header className={cn("sticky top-0 z-30 border-b backdrop-blur print:static", theme === "assess" ? "border-white/10 bg-enc-desk/80" : "border-enc-line bg-enc-sheet/80")}>
          <div className={cn("mx-auto flex h-14 items-center justify-between gap-3 px-4 sm:px-6", width)}>
            <Link href="/training" className="flex shrink-0 items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-brand-300">
              <img src="/medikarya.svg" width={28} height={28} alt="" className="h-7 w-7" />
              <span className="text-[16px] font-bold tracking-tight">MediKarya</span>
              {/* on a phone the lit menu pill already says where you are, so the tag gives its room to the menu */}
              <span className={cn("rounded-md px-1.5 py-0.5 text-[11px] leading-4 font-semibold tracking-[0.04em] uppercase", !bare && "hidden sm:inline", TAG[theme].className)}>{tag ?? TAG[theme].text}</span>
            </Link>
            {!bare && (
              <nav className="flex items-center gap-1" aria-label="Training">
                {NAV.map((n) => (
                  <Link
                    key={n.id}
                    href={n.href}
                    aria-current={active === n.id ? "page" : undefined}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-[13.5px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand-300",
                      active === n.id
                        ? n.id === "nursing"
                          ? "bg-teal-600 text-white"
                          : "bg-amber-400 text-amber-950"
                        : "text-enc-ink-2 hover:bg-enc-console hover:text-enc-ink"
                    )}
                  >
                    {/* on a phone the menu keeps one word each, so the logo still fits beside it */}
                    <span className="sm:hidden">{n.short}</span>
                    <span className="hidden sm:inline">{n.label}</span>
                  </Link>
                ))}
              </nav>
            )}
          </div>
        </header>
        <main className={cn("relative mx-auto px-4 py-8 sm:px-6 sm:py-12", width)}>{children}</main>
        {!bare && (
          <footer className="relative border-t border-enc-line">
            <div className={cn("mx-auto flex flex-wrap items-center justify-between gap-2 px-4 py-6 text-[12.5px] text-enc-ink-3 sm:px-6", width)}>
              <span>MediKarya Training</span>
              <span>
                Medical students: your cases are on <Link href="/dashboard" className="underline underline-offset-2 hover:text-enc-ink">your dashboard</Link>.
              </span>
            </div>
          </footer>
        )}
      </div>
    </div>
  )
}

/** The tiny uppercase label over a title, as the bedside and the dashboard use. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-[11px] font-semibold tracking-[0.09em] text-enc-ink-3 uppercase", className)}>{children}</p>
}

/** A white sheet on the desk. */
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-xl border border-enc-line bg-enc-sheet shadow-enc-sheet", className)}>{children}</div>
}

const BAND_TEXT = { ok: "text-enc-ok", warn: "text-enc-warn", crit: "text-enc-crit" } as const

/** A score in the monitor's monospace face, in the colour of how it went (90+ green, 70+ amber, below that red). */
export function Score({ value, className }: { value: number; className?: string }) {
  return <span className={cn("font-mono font-semibold tabular-nums", BAND_TEXT[scoreBand(value)], className)}>{value}</span>
}

const FOCUS = "focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-enc-desk focus-visible:outline-none"

/** The site's blue, for the training home and the report. */
export const BUTTON = cn("inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-[14px] font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:ring-brand-300 disabled:opacity-60", FOCUS)
export const BUTTON_QUIET = cn(
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-enc-line-strong bg-enc-sheet px-4 text-[14px] font-medium text-enc-ink-2 transition-colors hover:bg-enc-console hover:text-enc-ink focus-visible:ring-brand-300",
  FOCUS
)
/** Nursing: round and teal. */
export const NURSE_BUTTON = cn("inline-flex h-12 items-center justify-center gap-2 rounded-full bg-teal-600 px-7 text-[15px] font-semibold text-white shadow-md shadow-teal-600/20 transition-colors hover:bg-teal-700 focus-visible:ring-teal-300 disabled:opacity-60", FOCUS)
/** The assessment: amber on dark, square-shouldered, like the start of a timed paper. */
export const ASSESS_BUTTON = cn(
  "inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-amber-400 px-6 text-[15px] font-bold tracking-tight text-amber-950 shadow-lg shadow-amber-400/10 transition-colors hover:bg-amber-300 focus-visible:ring-amber-300 disabled:opacity-60",
  FOCUS
)
