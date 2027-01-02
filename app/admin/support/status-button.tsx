"use client"

import { useTransition } from "react"
import { Loader2 } from "lucide-react"
import { setSupportStatus } from "./actions"

export function StatusButton({ id, resolved }: { id: number; resolved: boolean }) {
  const [pending, start] = useTransition()
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => void (await setSupportStatus(id, resolved ? "open" : "resolved")))}
      className={
        resolved
          ? "inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          : "inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
      }
    >
      {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {resolved ? "Reopen" : "Mark resolved"}
    </button>
  )
}
