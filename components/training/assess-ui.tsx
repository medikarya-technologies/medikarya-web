import Link from "next/link"
import { Check, Lock, MapPin, Timer, Trophy } from "lucide-react"
import { cn } from "@/lib/utils"
import type { TrainingCase } from "@/lib/training/catalog"
import { Score } from "./training-shell"
import { Face } from "./faces"

// The assessment's own pieces, drawn on its dark hall (training-shell.tsx, theme "assess"): numbered rounds with a
// clock, a track of the rounds to the scorecard, and amber for the one thing that matters next. A round that is done
// is locked in: its score shows, and it cannot be opened again.

export const ROUND = "font-mono text-[12px] font-semibold tracking-[0.2em] text-amber-400 uppercase"

/** One round. Not taken: the card is the way in. Done: locked, with its score. */
export function RoundCard({ c, round, href, done, score }: { c: TrainingCase; round: number; href: string; done: boolean; score: number | null }) {
  const body = (
    <>
      <div className="flex items-center justify-between">
        <p className={ROUND}>Round {round}</p>
        {done ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-[12px] font-semibold text-enc-ink-2">
            <Lock className="h-3 w-3" /> Locked in
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 font-mono text-[13px] font-semibold text-enc-ink-2 tabular-nums">
            <Timer className="h-3.5 w-3.5 text-amber-400" /> {c.minutes}:00
          </span>
        )}
      </div>
      <div className="mt-5 flex items-center gap-4">
        <Face c={c} className={cn("h-16 w-16 ring-2 ring-white/10", done && "opacity-50 grayscale")} />
        <div className="min-w-0">
          <h2 className="text-[20px] leading-snug font-bold tracking-tight">{c.title}</h2>
          <p className="mt-1 inline-flex items-center gap-1 text-[13px] text-enc-ink-3">
            <MapPin className="h-3.5 w-3.5" /> {c.setting}
          </p>
        </div>
      </div>
      <div className="mt-auto pt-6">
        {done ? (
          <div className="flex items-end justify-between border-t border-white/10 pt-4">
            <span className="text-[13px] text-enc-ink-3">Your score</span>
            {score !== null ? <Score value={score} className="text-[34px] leading-none" /> : <span className="text-[14px] text-enc-ink-2">Being marked</span>}
          </div>
        ) : (
          <span className="flex h-11 items-center justify-center gap-2 rounded-lg bg-amber-400 text-[14.5px] font-bold text-slate-950 transition-colors group-hover:bg-amber-300">
            Start round {round}
          </span>
        )}
      </div>
    </>
  )
  const shell = "group relative flex h-full flex-col rounded-2xl border bg-enc-sheet/70 p-5 sm:p-6"
  if (done) return <div className={cn(shell, "border-white/5")}>{body}</div>
  return (
    <Link href={href} className={cn(shell, "border-white/10 transition-[border-color,transform] outline-none hover:-translate-y-0.5 hover:border-amber-400/50 focus-visible:ring-2 focus-visible:ring-amber-300")}>
      {body}
    </Link>
  )
}

/** The rounds as a track that ends at the scorecard: where the candidate is, at a glance. */
export function RoundTrack({ done, className }: { done: boolean[]; className?: string }) {
  const all = done.every(Boolean)
  const steps = [...done.map((d, i) => ({ label: `Round ${i + 1}`, state: d ? "done" : "todo" })), { label: "Scorecard", state: all ? "done" : "locked" }]
  return (
    <ol className={cn("flex items-center", className)}>
      {steps.map((s, i) => (
        <li key={s.label} className={cn("flex items-center", i < steps.length - 1 && "flex-1")}>
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[13px] font-bold",
                s.state === "done" ? "border-amber-400 bg-amber-400 text-slate-950" : "border-white/15 text-enc-ink-3"
              )}
            >
              {s.state === "done" ? i === steps.length - 1 ? <Trophy className="h-4 w-4" /> : <Check className="h-4 w-4" strokeWidth={3} /> : s.state === "locked" ? <Lock className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span className={cn("hidden text-[13px] font-semibold whitespace-nowrap sm:inline", s.state === "done" ? "text-enc-ink" : "text-enc-ink-3")}>{s.label}</span>
          </div>
          {i < steps.length - 1 && <span className={cn("mx-3 h-px flex-1", s.state === "done" ? "bg-amber-400/60" : "bg-white/10")} />}
        </li>
      ))}
    </ol>
  )
}
