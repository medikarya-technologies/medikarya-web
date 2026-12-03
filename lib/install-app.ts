"use client"

import { useSyncExternalStore } from "react"
import { trackEvent } from "@/lib/clarity"
import { parseCardMemory, type CardMemory, type InstallState } from "@/lib/install-card"

export { CARD_MAX_SHOWS, shouldShowCard, type CardMemory, type InstallState } from "@/lib/install-card"

// Installing MediKarya to the home screen, shared by the sidebar button and the card after a debrief.
//
// Chrome offers the install once per page load (the "beforeinstallprompt" event), often before any component that
// wants it has mounted: the debrief is loaded long after. So the offer is caught here, when this module first loads
// (the root layout imports it), and kept until someone uses it. iPhones never send the event: Safari only installs
// from Share > Add to Home Screen, so on iOS we can only show the steps.

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }


const SERVER: InstallState = { installed: false, canPrompt: false, ios: false }
let deferred: InstallEvent | null = null
let state: InstallState = SERVER
const listeners = new Set<() => void>()

function set(next: Partial<InstallState>) {
  state = { ...state, ...next }
  for (const l of listeners) l()
}

if (typeof window !== "undefined") {
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches || (window.navigator as { standalone?: boolean }).standalone === true
  const ua = window.navigator.userAgent.toLowerCase()
  // iPadOS reports itself as a Mac; a Mac has no touch screen.
  const ios = /iphone|ipad|ipod/.test(ua) || (ua.includes("macintosh") && window.navigator.maxTouchPoints > 1)
  state = { installed: standalone, canPrompt: false, ios }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault() // keep Chrome's own mini-bar away; we offer it at a better moment
    deferred = e as InstallEvent
    set({ canPrompt: true })
  })
  window.addEventListener("appinstalled", () => {
    deferred = null
    set({ installed: true, canPrompt: false })
    trackEvent("App_Installed")
  })
}

/** Shows Chrome's install box. Resolves to what the student chose, or null when there is no offer to show. */
export async function promptInstall(): Promise<"accepted" | "dismissed" | null> {
  if (!deferred) return null
  const e = deferred
  await e.prompt()
  const { outcome } = await e.userChoice
  // An offer can be shown once; Chrome sends a fresh one on a later page load if it was turned down.
  deferred = null
  set({ canPrompt: false, installed: outcome === "accepted" || state.installed })
  return outcome
}

export function useInstallApp(): InstallState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
    () => SERVER,
  )
}

const CARD_KEY = "mk_install_card"

export function readCardMemory(): CardMemory {
  try {
    return parseCardMemory(window.localStorage.getItem(CARD_KEY))
  } catch {
    return { shows: 0, dismissed: false }
  }
}

export function writeCardMemory(memory: CardMemory) {
  try {
    window.localStorage.setItem(CARD_KEY, JSON.stringify(memory))
  } catch {
    // private mode or storage full: the card may show again, which is harmless
  }
}
