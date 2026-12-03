"use client"

// "Keep MediKarya on your phone": offered at the end of a debrief, when a student has just finished a case and is
// most likely to want the next one. Few students came back for a second case (3 Dec 2026: 4 of 32), and the only
// install button sat at the bottom of the sidebar. Phones only, never once installed, gone for good after
// "Not now", and shown after at most three debriefs.

import { useEffect, useRef, useState } from "react"
import { PlusSquare, Share, Smartphone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { trackEvent } from "@/lib/clarity"
import { promptInstall, readCardMemory, shouldShowCard, useInstallApp, writeCardMemory } from "@/lib/install-app"

export function InstallAppCard() {
  const install = useInstallApp()
  const [show, setShow] = useState(false)
  const [iosSteps, setIosSteps] = useState(false)
  const [done, setDone] = useState(false)
  const counted = useRef(false)

  // Decided in the browser only (storage, screen), so the first render matches the server's: nothing.
  useEffect(() => {
    if (counted.current) return
    const phone = window.matchMedia("(pointer: coarse)").matches
    const memory = readCardMemory()
    if (!shouldShowCard(memory, install, phone)) return
    counted.current = true
    writeCardMemory({ ...memory, shows: memory.shows + 1 })
    setShow(true)
    trackEvent("Install_Card_Shown", { install_card_device: install.ios ? "ios" : "android" })
  }, [install])

  if (!show) return null

  if (done || install.installed) {
    return (
      <div className="mt-6 rounded-xl border border-enc-line bg-enc-sheet px-4 py-3 text-sm text-enc-ink-2">
        MediKarya is on your home screen. Your next patient is one tap away.
      </div>
    )
  }

  const add = async () => {
    trackEvent("Install_Card_Tapped")
    if (install.ios) {
      setIosSteps(true)
      return
    }
    const outcome = await promptInstall()
    trackEvent(outcome === "accepted" ? "Install_Card_Accepted" : "Install_Card_Declined")
    if (outcome === "accepted") {
      writeCardMemory({ ...readCardMemory(), dismissed: true })
      setDone(true)
    }
  }

  const notNow = () => {
    trackEvent("Install_Card_Dismissed")
    writeCardMemory({ ...readCardMemory(), dismissed: true })
    setShow(false)
  }

  return (
    <div className="mt-6 rounded-xl border border-enc-line-strong bg-enc-sheet p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
          <Smartphone className="h-[18px] w-[18px]" strokeWidth={1.9} />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="text-[15px] font-semibold text-enc-ink">Keep MediKarya on your phone</h4>
          <p className="mt-1 text-sm leading-relaxed text-enc-ink-2">
            Your next patient is one tap away. Add it to your home screen, no app store needed.
          </p>

          {iosSteps ? (
            <ol className="mt-3 space-y-2 text-sm text-enc-ink-2">
              <li className="flex items-center gap-2">
                <Share className="h-4 w-4 shrink-0 text-brand-600" />
                <span>
                  In Safari, tap <strong className="font-semibold text-enc-ink">Share</strong> at the bottom of the screen.
                </span>
              </li>
              <li className="flex items-center gap-2">
                <PlusSquare className="h-4 w-4 shrink-0 text-enc-ink" />
                <span>
                  Scroll down and tap <strong className="font-semibold text-enc-ink">Add to Home Screen</strong>.
                </span>
              </li>
            </ol>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={add} size="sm" className="bg-brand-600 text-white hover:bg-brand-700">
                Add to home screen
              </Button>
              <Button onClick={notNow} size="sm" variant="ghost" className="text-enc-ink-3 hover:bg-enc-desk hover:text-enc-ink">
                Not now
              </Button>
            </div>
          )}
          {iosSteps && (
            <button onClick={notNow} className="mt-3 text-xs text-enc-ink-3 underline-offset-2 hover:underline">
              Hide this
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
