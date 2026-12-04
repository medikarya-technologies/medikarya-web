"use client"

// What can be done with a scorecard: anyone can save it as a PDF (the browser's own print, which the page is laid out
// for); its owner also gets the link to send, since this page is the end of their assessment.

import { Download } from "lucide-react"
import { BUTTON_QUIET } from "./training-shell"
import { CopyLink } from "./copy-link"

export function SavePdf() {
  return (
    <button type="button" onClick={() => window.print()} className={BUTTON_QUIET}>
      <Download className="h-4 w-4" /> Save as PDF
    </button>
  )
}

export function ScorecardActions({ path, mine }: { path: string; mine: boolean }) {
  if (!mine) {
    return (
      <div className="mb-4 flex justify-end print:hidden">
        <SavePdf />
      </div>
    )
  }
  return (
    <div className="mb-5 flex flex-col gap-4 rounded-2xl border border-amber-300/60 bg-amber-50 p-5 sm:flex-row sm:items-center dark:border-amber-400/30 dark:bg-amber-400/[0.06] print:hidden">
      <div className="min-w-0 flex-1">
        <p className="text-[16px] font-bold">Your scorecard is ready</p>
        <p className="mt-1 text-[14px] leading-relaxed text-enc-ink-2">Send this link to a hospital or a recruiter. Anyone with it can read this page, so share it only with people you want to see it.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <CopyLink path={path} />
        <SavePdf />
      </div>
    </div>
  )
}
