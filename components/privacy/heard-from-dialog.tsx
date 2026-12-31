"use client"

// "How did you hear about MediKarya?": a small pop-up, once per account, the first time a student lands on a
// dashboard page after signing in (from /try or a normal login). Closing it leaves them on
// the page they were going to. One tap on a tile answers; a short thank-you follows, then it closes. Answers and skips
// are saved on the account (lib/signup-source.ts), so it never comes back on another device.
//
// It waits for the agreement pop-up (account-consent-check.tsx) so the two never open together, and it stays off case
// pages, where a live case may already be running; a brand-new student's first-patient briefing (?first=1) is the
// exception, since nothing has started there yet. There it comes before the first-patient welcome, which waits for it
// (lib/heard-from-gate.ts).

import { useEffect, useState } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { useUser } from "@clerk/nextjs"
import {
  Bot,
  Check,
  GraduationCap,
  Instagram,
  Linkedin,
  MessageCircle,
  Search,
  Sparkles,
  Users,
  Youtube,
  type LucideIcon,
} from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { hasRecordedConsent } from "@/lib/legal-consent"
import { saveHeardFrom, shouldAskHeardFrom } from "@/app/actions/signup-source"
import { HEARD_FROM, HEARD_FROM_SKIPPED } from "@/lib/signup-source"
import { setHeardFromGate } from "@/lib/heard-from-gate"

const ANSWERED = "mk_heard_from_answered"

// How each answer looks as a tile. The saved keys and the full labels (shown in admin) stay in lib/signup-source.ts;
// these are shorter so three fit across a phone.
const TILES: Record<(typeof HEARD_FROM)[number]["key"], { short: string; icon: LucideIcon; tint: string }> = {
  friend: { short: "A friend or classmate", icon: Users, tint: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" },
  group: { short: "WhatsApp or Telegram group", icon: MessageCircle, tint: "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300" },
  instagram: { short: "Instagram", icon: Instagram, tint: "bg-pink-100 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300" },
  youtube: { short: "YouTube", icon: Youtube, tint: "bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300" },
  google: { short: "Google search", icon: Search, tint: "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300" },
  linkedin: { short: "LinkedIn", icon: Linkedin, tint: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300" },
  college: { short: "My college or a teacher", icon: GraduationCap, tint: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300" },
  ai: { short: "ChatGPT or another AI", icon: Bot, tint: "bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300" },
  other: { short: "Somewhere else", icon: Sparkles, tint: "bg-slate-100 text-slate-600 dark:bg-slate-500/20 dark:text-slate-300" },
}

export function HeardFromDialog() {
  const { isLoaded, isSignedIn, user } = useUser()
  const pathname = usePathname()
  const firstCase = useSearchParams().get("first") === "1"
  const [ask, setAsk] = useState(false)
  const [done, setDone] = useState(false)
  const [choice, setChoice] = useState("")
  const [thanked, setThanked] = useState(false)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  const id = user?.id
  // Test mode's stand-in user cannot hold the agreement, so the agreement pop-up never opens there.
  const canStore = !!user && typeof (user as { update?: unknown }).update === "function"
  const agreementDone = !canStore || hasRecordedConsent(user?.unsafeMetadata)
  const onCasePage = /^\/dashboard\/cases\/[^/]+/.test(pathname ?? "") && !firstCase

  useEffect(() => {
    if (!isLoaded) return
    if (!isSignedIn || !id) return setHeardFromGate("clear")
    try {
      if (localStorage.getItem(ANSWERED) === id) return setHeardFromGate("clear")
    } catch {
      /* storage blocked: the server still knows */
    }
    let gone = false
    shouldAskHeardFrom()
      .then((yes) => {
        if (gone) return
        setAsk(yes)
        if (!yes) setHeardFromGate("clear")
      })
      .catch(() => setHeardFromGate("clear"))
    return () => {
      gone = true
    }
  }, [isLoaded, isSignedIn, id])

  // Opened only once the page has finished loading: the dialog hides the page behind it from screen readers, and
  // doing that to a loading skeleton (every one is marked aria-busy) before React has replaced it makes React report a
  // mismatch, and leaves the real page unhidden. So it waits until no skeleton is left, then a quiet moment.
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    let gone = false
    let timer = 0
    const check = () => {
      window.clearTimeout(timer)
      if (document.querySelector('[aria-busy="true"]')) return
      timer = window.setTimeout(() => {
        if (!gone && !document.querySelector('[aria-busy="true"]')) {
          setSettled(true)
          observer.disconnect()
        }
      }, 400)
    }
    const observer = new MutationObserver(check)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-busy"] })
    check()
    return () => {
      gone = true
      window.clearTimeout(timer)
      observer.disconnect()
    }
  }, [])

  const open = settled && ask && !done && agreementDone && !onCasePage
  useEffect(() => {
    if (ask) setHeardFromGate(done ? "clear" : "asking")
  }, [ask, done])

  async function answer(key: string) {
    if (saving) return
    setChoice(key)
    setSaving(true)
    setFailed(false)
    const ok = await saveHeardFrom(key).catch(() => false)
    setSaving(false)
    if (!ok) {
      setFailed(true)
      return
    }
    try {
      if (id) localStorage.setItem(ANSWERED, id)
    } catch {
      /* fine: the server will say not to ask */
    }
    // A skip just closes; a real answer gets a moment of thanks first.
    if (key === HEARD_FROM_SKIPPED) setDone(true)
    else setThanked(true)
  }

  useEffect(() => {
    if (!thanked) return
    const t = window.setTimeout(() => setDone(true), 1800)
    return () => window.clearTimeout(t)
  }, [thanked])

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) return
        if (thanked) setDone(true)
        else if (!saving) answer(HEARD_FROM_SKIPPED)
      }}
    >
      <DialogContent
        onPointerDownOutside={(e) => {
          if (!thanked) e.preventDefault()
        }}
        // Focus goes to the card itself, not the first tile, so nothing looks already picked.
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement | null)?.focus()
        }}
        className="gap-0 overflow-hidden p-0 outline-none sm:max-w-md"
      >
        {thanked ? (
          <div className="flex flex-col items-center px-6 py-9 text-center">
            <span className="animate-in zoom-in-50 fade-in flex size-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-[0_0_0_8px_var(--color-brand-100)] duration-300">
              <Check className="size-7" strokeWidth={3} />
            </span>
            <DialogTitle className="animate-in fade-in slide-in-from-bottom-1 mt-5 text-[17px] font-semibold text-enc-ink delay-100 duration-300 fill-mode-both">
              Thank you, that really helps
            </DialogTitle>
            <DialogDescription className="animate-in fade-in slide-in-from-bottom-1 mt-1.5 text-[13.5px] text-enc-ink-2 delay-200 duration-300 fill-mode-both">
              {firstCase ? "Now, your first patient is waiting." : "Back to your cases."}
            </DialogDescription>
            <button
              type="button"
              onClick={() => setDone(true)}
              className="mt-6 h-10 rounded-lg bg-brand-600 px-6 text-[14px] font-semibold text-white hover:bg-brand-700"
            >
              {firstCase ? "Meet my patient" : "Let's go"}
            </button>
          </div>
        ) : (
          <>
            <DialogHeader className="gap-1 bg-gradient-to-b from-brand-50 to-transparent px-5 pt-6 pb-4 text-left">
              <span className="mb-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-100 px-2.5 py-1 text-[11.5px] font-semibold text-brand-700">
                <Sparkles className="size-3.5" /> One quick question
              </span>
              <DialogTitle className="text-[18px] font-semibold tracking-tight text-enc-ink">How did you find MediKarya?</DialogTitle>
              <DialogDescription className="text-[13.5px] leading-relaxed text-enc-ink-2">
                Tap one. We ask only once, and it shows us where to find more students like you.
              </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-3 gap-2 px-4 pb-2 sm:px-5" role="group" aria-label="How did you find MediKarya?">
              {HEARD_FROM.map((o, i) => {
                const tile = TILES[o.key]
                const Icon = tile.icon
                const picked = choice === o.key && (saving || failed)
                return (
                  <button
                    key={o.key}
                    type="button"
                    disabled={saving}
                    onClick={() => answer(o.key)}
                    aria-label={o.label}
                    style={{ animationDelay: `${i * 35}ms` }}
                    className={cn(
                      "animate-in fade-in slide-in-from-bottom-2 fill-mode-both group relative flex min-h-[92px] flex-col items-center justify-center gap-2 rounded-xl border border-enc-line bg-enc-sheet px-1.5 py-3 text-center duration-300",
                      "transition-[transform,border-color,box-shadow] hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-[0_6px_16px_-8px_rgba(15,23,42,0.25)] active:scale-[0.97]",
                      "focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:outline-none disabled:cursor-default",
                      picked && "border-brand-500 ring-2 ring-brand-200",
                      saving && !picked && "opacity-50",
                    )}
                  >
                    <span className={cn("flex size-10 items-center justify-center rounded-full transition-transform group-hover:scale-110", tile.tint)}>
                      <Icon className="size-5" />
                    </span>
                    <span className="text-[12px] leading-tight font-medium text-enc-ink">{tile.short}</span>
                    {picked && saving && (
                      <span className="absolute top-1.5 right-1.5 size-2 animate-pulse rounded-full bg-brand-500" aria-hidden />
                    )}
                  </button>
                )
              })}
            </div>
            <div className="flex flex-col items-center gap-1 px-5 pt-2 pb-5">
              {failed && <p className="text-[12px] text-red-600">That did not save. Check your connection and tap again.</p>}
              <button
                type="button"
                disabled={saving}
                onClick={() => answer(HEARD_FROM_SKIPPED)}
                className="px-3 py-1.5 text-[13px] text-enc-ink-3 hover:text-enc-ink"
              >
                Skip this question
              </button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
