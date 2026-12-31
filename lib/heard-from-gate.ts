"use client"

// Lets other pop-ups wait for "How did you hear about MediKarya?" (components/privacy/heard-from-dialog.tsx), so two
// never open on top of each other. The question decides first, right after sign-in; a brand-new student's welcome
// over the first patient (components/cases/first-case-welcome.tsx) opens once it is answered, skipped or not needed.

import { useEffect, useState, useSyncExternalStore } from "react"

type Gate = "deciding" | "asking" | "clear"

let gate: Gate = "deciding"
const listeners = new Set<() => void>()

export function setHeardFromGate(next: Gate) {
  if (gate === next) return
  gate = next
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * True once the question is out of the way. If it has not decided within a few seconds (a slow or failed request),
 * the other pop-up goes ahead rather than wait for ever.
 */
export function useHeardFromClear(): boolean {
  const current = useSyncExternalStore(subscribe, () => gate, () => "deciding" as Gate)
  const [timedOut, setTimedOut] = useState(false)
  useEffect(() => {
    if (current !== "deciding") return
    const timer = setTimeout(() => setTimedOut(true), 4000)
    return () => clearTimeout(timer)
  }, [current])
  return current === "clear" || (current === "deciding" && timedOut)
}
