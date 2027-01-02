"use client"

// "Help and support": a student picks what it is about, writes to us, and we reply by email. On the dashboard's
// Support page (signed in, so we reply to the account's email) and on the public /support page (where someone
// signed out types an email). The server decides which email to use (lib/support/submit-support.ts); if it finds
// none, the form asks for one. When the request cannot be stored, it offers the same message as an email.

import { useState } from "react"
import { usePathname } from "next/navigation"
import { CheckCircle2, Loader2, Mail } from "lucide-react"
import { cn } from "@/lib/utils"
import { sendSupportRequest } from "@/app/actions/support"
import { MAX_SUPPORT_MESSAGE, SUPPORT_INBOX, SUPPORT_TOPICS, topicLabel, type SupportTopic } from "@/lib/support/support-request"

const field =
  "w-full rounded-lg border border-enc-line-strong bg-enc-sheet px-3.5 text-[15px] text-enc-ink outline-none transition-colors placeholder:text-enc-ink-3 focus:border-brand-500"

export function SupportForm({ signedIn }: { signedIn: boolean }) {
  const page = usePathname()
  const [topic, setTopic] = useState<SupportTopic | null>(null)
  const [message, setMessage] = useState("")
  const [email, setEmail] = useState("")
  const [askEmail, setAskEmail] = useState(!signedIn)
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle")
  const [error, setError] = useState<string | null>(null)

  if (state === "sent") {
    return (
      <div className="flex items-start gap-3 rounded-lg bg-enc-desk p-4" role="status">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-enc-ok" strokeWidth={2} />
        <div>
          <p className="text-[15px] font-semibold text-enc-ink">Thank you, we have it.</p>
          <p className="mt-1 text-[14px] leading-relaxed text-enc-ink-2">We reply by email, usually within two working days.</p>
          <button
            type="button"
            onClick={() => {
              setState("idle")
              setTopic(null)
              setMessage("")
            }}
            className="mt-3 text-[13.5px] font-medium text-brand-700 hover:text-brand-800 hover:underline"
          >
            Send another
          </button>
        </div>
      </div>
    )
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!topic) return setError("Choose what it is about.")
    setState("sending")
    setError(null)
    const result = await sendSupportRequest({ topic, message, email: askEmail ? email : undefined, page }).catch(() => null)
    if (result?.ok) return setState("sent")
    if (result && result.reason === "no-email") setAskEmail(true)
    setError(result?.message ?? "We could not send that just now.")
    setState(result?.reason === "unavailable" || !result ? "failed" : "idle")
  }

  const mailto = `mailto:${SUPPORT_INBOX}?subject=${encodeURIComponent(`Support: ${topic ? topicLabel(topic) : "Help"}`)}&body=${encodeURIComponent(message)}`

  return (
    <form onSubmit={submit} className="space-y-5">
      <fieldset>
        <legend className="mb-2 text-[13.5px] font-semibold text-enc-ink">What is it about?</legend>
        <div className="flex flex-wrap gap-2">
          {SUPPORT_TOPICS.map((t) => {
            const on = t.id === topic
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setTopic(t.id)
                  setError(null)
                }}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-[13.5px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand-300",
                  on ? "border-brand-600 bg-brand-600 text-white" : "border-enc-line-strong bg-enc-sheet text-enc-ink-2 hover:text-enc-ink"
                )}
              >
                {t.label}
              </button>
            )
          })}
        </div>
      </fieldset>

      <label className="block">
        <span className="mb-1.5 block text-[13.5px] font-semibold text-enc-ink">Your message</span>
        <textarea
          required
          rows={5}
          maxLength={MAX_SUPPORT_MESSAGE}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="What happened, and what you were trying to do."
          className={cn(field, "resize-y py-2.5 leading-relaxed")}
        />
        {message.length > MAX_SUPPORT_MESSAGE - 300 && (
          <span className="mt-1 block text-right font-mono text-[12px] text-enc-ink-3 tabular-nums">
            {message.length} / {MAX_SUPPORT_MESSAGE}
          </span>
        )}
      </label>

      {askEmail && (
        <label className="block">
          <span className="mb-1.5 block text-[13.5px] font-semibold text-enc-ink">Your email</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={cn(field, "h-11")}
          />
          <span className="mt-1 block text-[12.5px] text-enc-ink-3">We use it only to reply.</span>
        </label>
      )}
      {!askEmail && <p className="text-[13px] text-enc-ink-3">We will reply to your account&rsquo;s email.</p>}

      {error && (
        <p className="text-[14px] text-enc-crit" role="alert">
          {error}
          {state === "failed" && (
            <>
              {" "}
              <a href={mailto} className="inline-flex items-center gap-1 font-medium text-brand-700 underline-offset-2 hover:underline">
                <Mail className="h-3.5 w-3.5" /> Email it to us instead
              </a>
            </>
          )}
        </p>
      )}

      <button
        type="submit"
        disabled={state === "sending"}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-60"
      >
        {state === "sending" && <Loader2 className="h-4 w-4 animate-spin" />}
        Send
      </button>
    </form>
  )
}
