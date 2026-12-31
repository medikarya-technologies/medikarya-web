"use client"

// "How did you hear about MediKarya?": a small pop-up, once per account, the first time a student lands on a
// dashboard page after signing in (from /try or a normal login). One dropdown and Continue; closing it leaves them on
// the page they were going to. Answers and skips are saved on the account (lib/signup-source.ts), so it never comes
// back on another device.
//
// It waits for the agreement pop-up (account-consent-check.tsx) so the two never open together, and it stays off case
// pages, where a live case may already be running; a brand-new student's first-patient briefing (?first=1) is the
// exception, since nothing has started there yet. There it comes before the first-patient welcome, which waits for it
// (lib/heard-from-gate.ts).

import { useEffect, useState } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { useUser } from "@clerk/nextjs"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { hasRecordedConsent } from "@/lib/legal-consent"
import { saveHeardFrom, shouldAskHeardFrom } from "@/app/actions/signup-source"
import { HEARD_FROM, HEARD_FROM_SKIPPED } from "@/lib/signup-source"
import { setHeardFromGate } from "@/lib/heard-from-gate"

const ANSWERED = "mk_heard_from_answered"

export function HeardFromDialog() {
  const { isLoaded, isSignedIn, user } = useUser()
  const pathname = usePathname()
  const firstCase = useSearchParams().get("first") === "1"
  const [ask, setAsk] = useState(false)
  const [done, setDone] = useState(false)
  const [choice, setChoice] = useState("")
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
    setDone(true)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && !saving) answer(HEARD_FROM_SKIPPED) }}>
      <DialogContent onPointerDownOutside={(e) => e.preventDefault()} className="gap-0 p-0 sm:max-w-sm">
        <DialogHeader className="gap-1.5 px-5 pt-5 pb-0 text-left">
          <DialogTitle className="text-[15.5px] font-semibold text-enc-ink">How did you hear about MediKarya?</DialogTitle>
          <DialogDescription className="text-[13.5px] leading-relaxed text-enc-ink-2">
            One quick question, asked only once. It helps us reach more students like you.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3 px-5 pt-4 pb-5"
          onSubmit={(e) => {
            e.preventDefault()
            if (choice) answer(choice)
          }}
        >
          <select
            value={choice}
            onChange={(e) => setChoice(e.target.value)}
            aria-label="How did you hear about MediKarya?"
            className="h-10 w-full rounded-lg border border-enc-line-strong bg-enc-sheet px-3 text-[14px] text-enc-ink outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
          >
            <option value="" disabled>
              Choose one
            </option>
            {HEARD_FROM.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
          {failed && <p className="text-[12px] text-red-600">That did not save. Check your connection and try again.</p>}
          <DialogFooter className="flex-col gap-2 sm:flex-col">
            <Button type="submit" disabled={!choice || saving} className="h-10 w-full rounded-lg bg-brand-600 text-[14px] font-semibold text-white shadow-none hover:bg-brand-700">
              {saving ? "Saving..." : "Continue"}
            </Button>
            <button type="button" disabled={saving} onClick={() => answer(HEARD_FROM_SKIPPED)} className="text-[13px] text-enc-ink-3 hover:text-enc-ink">
              Skip
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
