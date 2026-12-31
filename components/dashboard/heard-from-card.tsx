"use client"

// "How did you hear about MediKarya?": asked once per account on the dashboard home, one tap to answer or skip
// (lib/signup-source.ts). The answer tells us what a link cannot: a friend, a batch group, a teacher. Shown only once
// the server says this student has not answered; this browser remembers an answer so it does not ask the server again.

import { useEffect, useState } from "react"
import { Check, X } from "lucide-react"
import { useUser } from "@clerk/nextjs"
import { cn } from "@/lib/utils"
import { Eyebrow, Paper } from "@/components/cases/encounter-ui"
import { saveHeardFrom, shouldAskHeardFrom } from "@/app/actions/signup-source"
import { HEARD_FROM, HEARD_FROM_SKIPPED } from "@/lib/signup-source"

const ANSWERED = "mk_heard_from_answered"

export function HeardFromCard() {
  const { isLoaded, user } = useUser()
  const id = user?.id
  const [state, setState] = useState<"hidden" | "asking" | "other" | "saving" | "thanks">("hidden")
  const [note, setNote] = useState("")
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!isLoaded || !id) return
    try {
      if (localStorage.getItem(ANSWERED) === id) return
    } catch {
      /* storage blocked: the server still knows */
    }
    let gone = false
    shouldAskHeardFrom()
      .then((ask) => {
        if (!gone && ask) setState("asking")
      })
      .catch(() => {})
    return () => {
      gone = true
    }
  }, [isLoaded, id])

  if (state === "hidden") return null

  async function answer(key: string, text?: string) {
    setState("saving")
    setFailed(false)
    const ok = await saveHeardFrom(key, text).catch(() => false)
    if (!ok) {
      setFailed(true)
      setState(key === "other" ? "other" : "asking")
      return
    }
    try {
      if (id) localStorage.setItem(ANSWERED, id)
    } catch {
      /* fine: the server will say not to ask */
    }
    if (key === HEARD_FROM_SKIPPED) setState("hidden")
    else {
      setState("thanks")
      setTimeout(() => setState("hidden"), 2500)
    }
  }

  if (state === "thanks") {
    return (
      <Paper className="flex items-center gap-2 p-5 text-sm text-enc-ink-2" aria-live="polite">
        <Check className="h-4 w-4 text-brand-600" /> Thank you. That helps us reach more students like you.
      </Paper>
    )
  }

  const saving = state === "saving"
  return (
    <Paper className="h-fit p-5" aria-labelledby="heard-from-title">
      <div className="flex items-start justify-between gap-3">
        <Eyebrow>One quick question</Eyebrow>
        <button
          type="button"
          onClick={() => answer(HEARD_FROM_SKIPPED)}
          disabled={saving}
          aria-label="Skip this question"
          className="-mt-1 -mr-1 rounded p-1 text-enc-ink-3 outline-none hover:text-enc-ink focus-visible:ring-2 focus-visible:ring-brand-300"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <h2 id="heard-from-title" className="mt-2 text-[15px] font-semibold leading-snug text-enc-ink">
        How did you hear about MediKarya?
      </h2>

      {state === "other" ? (
        <form
          className="mt-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault()
            answer("other", note)
          }}
        >
          <input
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            placeholder="Where? (optional)"
            aria-label="Where did you hear about MediKarya?"
            className="h-9 w-full rounded-lg border border-enc-line-strong bg-transparent px-3 text-sm text-enc-ink outline-none placeholder:text-enc-ink-3 focus-visible:ring-2 focus-visible:ring-brand-300"
          />
          <div className="flex items-center gap-3">
            <button type="submit" disabled={saving} className="h-8 rounded-lg bg-brand-600 px-3 text-[13px] font-semibold text-white outline-none hover:bg-brand-700 focus-visible:ring-2 focus-visible:ring-brand-300 disabled:opacity-60">
              Send
            </button>
            <button type="button" onClick={() => setState("asking")} className="text-[13px] text-enc-ink-3 hover:text-enc-ink">
              Back
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {HEARD_FROM.map((o) => (
            <button
              key={o.key}
              type="button"
              disabled={saving}
              onClick={() => (o.key === "other" ? setState("other") : answer(o.key))}
              className={cn(
                "inline-flex items-center rounded-full border border-enc-line-strong px-3 py-1.5 text-[13px] text-enc-ink-2 outline-none transition-colors",
                "hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 focus-visible:ring-2 focus-visible:ring-brand-300 disabled:opacity-60",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
      {failed && <p className="mt-2 text-[12.5px] text-enc-crit">That did not save. Please try again.</p>}
    </Paper>
  )
}
