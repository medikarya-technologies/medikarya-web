// What a training page looks like while it is on the way: the same frame and theme, and the same shapes in the same
// places (the beds of a shift, the rounds of the assessment, the briefing, the scorecard), so nothing jumps when the
// page arrives. As components/dashboard/skeletons.tsx: no state and no client code, just markup. The menu is drawn
// for real, so the person can still move on while they wait.

import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { TrainingShell } from "./training-shell"

const block = "animate-pulse rounded-md bg-enc-console"
const sheet = "rounded-xl border border-enc-line bg-enc-sheet shadow-enc-sheet"

function Bar({ className }: { className?: string }) {
  return <div className={cn(block, className)} />
}

const Busy = ({ children, label = "Loading" }: { children: ReactNode; label?: string }) => (
  <div role="status" aria-busy aria-label={label}>
    {children}
  </div>
)

// ── Nursing ──────────────────────────────────────────────────────────────────

function BedSkeleton() {
  return (
    <div className="flex items-center gap-4 rounded-3xl bg-enc-sheet p-4 ring-1 ring-enc-line sm:gap-5 sm:p-5">
      <div className="h-20 w-20 shrink-0 animate-pulse rounded-2xl bg-teal-50 sm:h-24 sm:w-24 dark:bg-teal-950/60" />
      <div className="flex-1 space-y-2">
        <Bar className="h-3 w-32" />
        <Bar className="h-5 w-56 max-w-full" />
        <Bar className="h-3.5 w-full" />
      </div>
      <div className="h-12 w-12 shrink-0 animate-pulse rounded-full bg-teal-100 dark:bg-teal-950" />
    </div>
  )
}

export function NurseListSkeleton({ count }: { count: number }) {
  return (
    <TrainingShell theme="nursing" active="nursing">
      <Busy>
        <Bar className="h-4 w-20" />
        <Bar className="mt-2.5 h-9 w-72 max-w-full" />
        <Bar className="mt-3 h-4 w-80 max-w-full" />
        <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[4.75rem] animate-pulse rounded-2xl bg-enc-sheet/70 ring-1 ring-enc-line" />
          ))}
        </div>
        <div className="mt-8 space-y-4">
          {Array.from({ length: count }, (_, i) => (
            <BedSkeleton key={i} />
          ))}
        </div>
      </Busy>
    </TrainingShell>
  )
}

export function NurseBriefingSkeleton() {
  return (
    <TrainingShell theme="nursing" active="nursing">
      <Busy>
        <Bar className="mb-6 h-4 w-36" />
        <div className="rounded-[2rem] bg-enc-sheet p-6 ring-1 ring-enc-line sm:p-10">
          <div className="mx-auto h-32 w-32 animate-pulse rounded-full bg-teal-50 dark:bg-teal-950/60" />
          <Bar className="mx-auto mt-5 h-3.5 w-56" />
          <Bar className="mx-auto mt-3 h-8 w-72 max-w-full" />
          <Bar className="mx-auto mt-3 h-4 w-96 max-w-full" />
          <div className="mx-auto mt-8 grid max-w-xl gap-2.5 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-2xl bg-teal-50/70 dark:bg-teal-950/40" />
            ))}
          </div>
          <div className="mx-auto mt-8 h-12 w-64 max-w-full animate-pulse rounded-full bg-teal-100 dark:bg-teal-950" />
        </div>
      </Busy>
    </TrainingShell>
  )
}

// ── Assessment (dark) ────────────────────────────────────────────────────────

const hall = "rounded-2xl border border-white/10 bg-enc-sheet/70"

export function AssessHomeSkeleton() {
  return (
    <TrainingShell theme="assess" active="assess">
      <Busy>
        <Bar className="h-3 w-40" />
        <Bar className="mt-4 h-12 w-80 max-w-full" />
        <Bar className="mt-3 h-12 w-72 max-w-full" />
        <Bar className="mt-3 h-12 w-96 max-w-full" />
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className={cn(hall, "flex h-72 overflow-hidden")}>
              <div className="flex-1 space-y-3 p-6">
                <Bar className="h-3 w-44" />
                <Bar className="h-7 w-40" />
                <Bar className="mt-6 h-4 w-56 max-w-full" />
                <Bar className="h-4 w-48" />
              </div>
              <div className="w-24 border-l border-dashed border-white/15 sm:w-28" />
            </div>
          ))}
        </div>
      </Busy>
    </TrainingShell>
  )
}

export function AssessSetSkeleton({ rounds = 2 }: { rounds?: number }) {
  return (
    <TrainingShell theme="assess" active="assess">
      <Busy>
        <Bar className="h-3 w-64 max-w-full" />
        <Bar className="mt-3 h-12 w-64 max-w-full" />
        <Bar className="mt-4 h-4 w-96 max-w-full" />
        <div className="mt-8 flex max-w-xl items-center gap-3">
          {Array.from({ length: rounds + 1 }, (_, i) => (
            <div key={i} className="flex flex-1 items-center gap-3 last:flex-none">
              <div className="h-8 w-8 shrink-0 animate-pulse rounded-full border border-white/15" />
              {i < rounds && <div className="h-px flex-1 bg-white/10" />}
            </div>
          ))}
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {Array.from({ length: rounds }, (_, i) => (
            <div key={i} className={cn(hall, "h-64 p-6")}>
              <Bar className="h-3 w-20" />
              <div className="mt-6 flex items-center gap-4">
                <div className="h-16 w-16 shrink-0 animate-pulse rounded-full bg-enc-console" />
                <div className="flex-1 space-y-2">
                  <Bar className="h-5 w-48 max-w-full" />
                  <Bar className="h-3 w-28" />
                </div>
              </div>
              <div className="mt-10 h-11 animate-pulse rounded-lg bg-amber-400/20" />
            </div>
          ))}
        </div>
        <div className="mt-6 h-28 rounded-2xl border border-dashed border-white/10" />
      </Busy>
    </TrainingShell>
  )
}

export function AssessBriefingSkeleton() {
  return (
    <TrainingShell theme="assess" active="assess">
      <Busy>
        <Bar className="mb-6 h-4 w-40" />
        <div className="mx-auto max-w-3xl">
          <Bar className="h-3 w-56" />
          <Bar className="mt-3 h-11 w-96 max-w-full" />
          <Bar className="mt-4 h-4 w-full max-w-2xl" />
          <div className="mt-7 h-40 rounded-2xl border border-white/10 bg-enc-scope" />
          <div className="mt-6 grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
            <div className="space-y-3">
              <Bar className="h-3 w-20" />
              {[0, 1, 2].map((i) => (
                <Bar key={i} className="h-4 w-full" />
              ))}
            </div>
            <div className="h-48 rounded-2xl border border-amber-400/30 bg-amber-400/[0.07]" />
          </div>
        </div>
      </Busy>
    </TrainingShell>
  )
}

// ── Home and scorecard ───────────────────────────────────────────────────────

export function HomeSkeleton() {
  return (
    <TrainingShell wide>
      <Busy>
        <div className="mx-auto flex max-w-2xl flex-col items-center gap-3">
          <Bar className="h-3 w-40" />
          <Bar className="h-12 w-[32rem] max-w-full" />
          <Bar className="h-4 w-[28rem] max-w-full" />
        </div>
        <div className="mt-12 grid gap-5 lg:grid-cols-2">
          <div className="h-[26rem] animate-pulse rounded-[2rem] bg-teal-50 ring-1 ring-teal-100 dark:bg-teal-950/50 dark:ring-teal-900" />
          <div className="h-[26rem] animate-pulse rounded-[2rem] bg-slate-900 ring-1 ring-white/10" />
        </div>
      </Busy>
    </TrainingShell>
  )
}

export function ReportSkeleton() {
  return (
    <TrainingShell theme="report">
      <Busy label="Loading the scorecard">
        <div className="dark overflow-hidden rounded-2xl">
          <div className="flex flex-col gap-6 bg-enc-desk p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div className="flex-1 space-y-3">
              <Bar className="h-3 w-40" />
              <Bar className="h-9 w-64 max-w-full" />
              <Bar className="h-4 w-72 max-w-full" />
            </div>
            <div className="h-28 w-28 shrink-0 animate-pulse rounded-full border-8 border-enc-console" />
          </div>
          <div className="h-16 border-t border-white/10 bg-enc-desk" />
        </div>
        {[0, 1].map((i) => (
          <div key={i} className="mt-5 rounded-xl border border-enc-line bg-enc-sheet p-6 sm:p-7">
            <div className="flex items-start gap-4">
              <div className="h-14 w-14 shrink-0 animate-pulse rounded-full bg-enc-console" />
              <div className="flex-1 space-y-2">
                <Bar className="h-3 w-24" />
                <Bar className="h-5 w-56 max-w-full" />
              </div>
              <Bar className="h-8 w-12" />
            </div>
            <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
              {[0, 1, 2].map((j) => (
                <div key={j} className="h-[4.5rem] animate-pulse rounded-lg border border-enc-line bg-enc-desk/60" />
              ))}
            </div>
          </div>
        ))}
      </Busy>
    </TrainingShell>
  )
}

/**
 * The bedside while it opens (the case is being started on the server and the encounter's code is loading): the top
 * bar, the patient rail with its dark monitor, and the conversation, in the places the bedside will draw them.
 */
export function BedsideSkeleton() {
  return (
    <div className="flex min-h-screen flex-col bg-enc-desk" role="status" aria-busy aria-label="Opening the bedside">
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-enc-line bg-enc-sheet px-4">
        <div className="h-9 w-9 animate-pulse rounded-full bg-enc-console" />
        <div className="space-y-1.5">
          <Bar className="h-4 w-48" />
          <Bar className="h-3 w-32" />
        </div>
        <div className="ml-auto h-9 w-28 animate-pulse rounded-lg bg-enc-crit-soft" />
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="hidden w-[340px] shrink-0 flex-col gap-4 border-r border-enc-line p-4 md:flex">
          <div className={cn(sheet, "flex gap-3 p-3")}>
            <div className="h-20 w-20 shrink-0 animate-pulse rounded-lg bg-enc-console" />
            <div className="flex-1 space-y-2 pt-1">
              <Bar className="h-4 w-28" />
              <Bar className="h-3 w-20" />
              <Bar className="h-3 w-24" />
            </div>
          </div>
          <div className="space-y-3 rounded-xl bg-enc-scope p-4">
            <div className="h-3 w-28 rounded bg-enc-scope-raised" />
            <div className="h-14 rounded bg-enc-scope-raised/60" />
            <div className="grid grid-cols-2 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded bg-enc-scope-raised" />
              ))}
            </div>
          </div>
          <Bar className="h-8 w-40" />
          <Bar className="h-2 w-full" />
        </div>
        <div className="flex flex-1 flex-col p-4 sm:p-6">
          <Bar className="h-4 w-full max-w-2xl" />
          <div className="mt-4 flex gap-2">
            {[0, 1, 2, 3].map((i) => (
              <Bar key={i} className="h-8 w-24 rounded-lg" />
            ))}
          </div>
          <div className="mt-6 flex-1 space-y-3">
            <Bar className="h-10 w-2/3 rounded-2xl" />
            <Bar className="ml-auto h-10 w-1/2 rounded-2xl" />
          </div>
          <p className="py-4 text-center text-[13px] font-medium text-enc-ink-3">Getting the patient ready…</p>
          <div className="h-12 animate-pulse rounded-xl border border-enc-line bg-enc-sheet" />
        </div>
      </div>
    </div>
  )
}
