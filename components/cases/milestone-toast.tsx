import { useState, type CSSProperties } from "react"
import Link from "next/link"
import { ChevronRight, Trophy } from "lucide-react"
import type { MilestoneNotice } from "@/app/actions/evaluate"
import { AchievementMedal } from "@/components/dashboard/achievement-medal"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Toast, ToastProvider, ToastViewport } from "@/components/ui/toast"
import styles from "./milestone-toast.module.css"

function FeaturedMedal({ id }: Pick<MilestoneNotice, "id">) {
  return (
    <div className={`${styles.award} relative grid place-items-center`} aria-hidden>
      <svg viewBox="0 0 240 132" className="absolute inset-0 size-full" fill="none">
        <g fill="none" strokeWidth="3" strokeLinecap="round">
          <path stroke="#2997ea" d="M38 39v12m-6-6h12m153 43v10m-5-5h10M163 9l3-5" />
          <path stroke="#ffac37" d="M65 14l4 6m108 44 5-5M39 105l5-6" />
          <circle cx="201" cy="31" r="4" stroke="#ffc744" />
          <circle cx="70" cy="81" r="3" stroke="#38b8ab" />
          <path stroke="#47c5b9" d="M213 62l6 4M16 76l5-4" />
        </g>
      </svg>
      <AchievementMedal id={id} size="featured" />
    </div>
  )
}

export function MilestonePopup({ earned, onDone }: { earned: MilestoneNotice[]; onDone: () => void }) {
  const [origin, setOrigin] = useState<CSSProperties | null>(null)
  const [closing, setClosing] = useState(false)
  const single = earned.length === 1
  const label = single ? "Achievement unlocked" : `${earned.length} achievements unlocked`

  const pillContent = (
    <>
      <span className="grid size-13 shrink-0 place-items-center rounded-full bg-white/15">
        <Trophy size={24} aria-hidden />
      </span>
      {label}
      <ChevronRight size={18} aria-hidden />
    </>
  )

  function expand(button: HTMLButtonElement) {
    // Start at the painted position, even if the student taps during the entrance.
    const rect = button.getBoundingClientRect()
    setOrigin({
      "--pill-x": `${rect.left + rect.width / 2}px`,
      "--pill-y": `${rect.top + rect.height / 2}px`,
      "--pill-width": `${rect.width}px`,
      "--pill-height": `${rect.height}px`,
      "--pill-color": getComputedStyle(button.parentElement!).backgroundColor,
    } as CSSProperties)
  }

  if (!origin) {
    return (
      <ToastProvider>
        <ToastViewport className="inset-x-0 top-auto bottom-0 mx-auto w-fit max-w-full pb-6 sm:inset-x-0" />
        <Toast duration={7000} onOpenChange={open => { if (!open) onDone() }} className={styles.pill}>
          <button type="button" aria-haspopup="dialog" onClick={event => expand(event.currentTarget)}
            className="flex w-full cursor-pointer items-center gap-3 rounded-full pr-4 text-sm font-semibold focus-visible:outline-2 focus-visible:-outline-offset-4">
            {pillContent}
          </button>
        </Toast>
      </ToastProvider>
    )
  }

  return (
    <Dialog open={!closing} onOpenChange={open => { if (!open) setClosing(true) }}>
      <DialogContent
        style={origin}
        onCloseAutoFocus={() => { if (closing) onDone() }}
        className={`${styles.dialog} max-h-[90dvh] gap-0 overflow-y-auto rounded-3xl border-0 bg-enc-sheet text-center text-enc-ink sm:max-w-[400px]`}
      >
        <div aria-hidden="true" className={`${styles.echo} items-center gap-3 pr-4 text-sm font-semibold text-white`}>
          {pillContent}
        </div>
        {single && <FeaturedMedal id={earned[0].id} />}
        <DialogTitle className="mt-4 text-2xl font-bold tracking-tight">Congratulations!</DialogTitle>
        <DialogDescription className="mt-1 text-enc-ink-2">
          {single ? "You unlocked a new achievement." : `You unlocked ${earned.length} new achievements.`}
        </DialogDescription>
        <ul className={`mt-5 grid gap-2 ${single ? "text-center" : "text-left"}`}>
          {earned.map((m, index) => (
            <li key={m.id} className="flex items-center gap-3 rounded-2xl bg-brand-50 p-3">
              {!single && (
                <div className={styles.rowMedal} style={{ animationDelay: `${240 + Math.min(index, 4) * 75}ms` }}>
                  <AchievementMedal id={m.id} size="row" />
                </div>
              )}
              <div className="flex-1">
                <p className="text-sm font-semibold">{m.title}</p>
                <p className="mt-0.5 text-[13px] leading-snug text-enc-ink-2">{m.detail}</p>
              </div>
            </li>
          ))}
        </ul>
        <DialogClose className="mt-5 cursor-pointer rounded-full bg-brand-600 py-3 text-sm font-semibold text-white hover:bg-brand-700">
          Continue
        </DialogClose>
        <Link
          href="/dashboard/achievements"
          prefetch={false}
          className="mt-2 justify-self-center rounded-lg px-3 py-2 text-sm font-medium text-brand-700 hover:underline"
        >
          View achievements
        </Link>
      </DialogContent>
    </Dialog>
  )
}
