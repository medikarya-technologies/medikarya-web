"use client"

import { useState } from "react"
import { Check, Copy } from "lucide-react"
import { BUTTON_QUIET } from "./training-shell"

/** Copies a page of this site as a full link, for sending to someone else. */
export function CopyLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).toString())
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt("Copy this link:", new URL(path, window.location.origin).toString())
    }
  }
  return (
    <button type="button" onClick={copy} className={BUTTON_QUIET}>
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      {copied ? "Copied" : "Copy the link"}
    </button>
  )
}
