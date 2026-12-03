"use client"

import { useState } from "react"
import { promptInstall, useInstallApp } from "@/lib/install-app"
import { Button } from "@/components/ui/button"
import { Download, Share, PlusSquare } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export function InstallPrompt() {
  // Chrome's offer is caught once per page load in lib/install-app, shared with the card after a debrief.
  const { installed, canPrompt, ios } = useInstallApp()
  const [showIOSDialog, setShowIOSDialog] = useState(false)

  const handleInstallClick = async () => {
    if (ios) {
      setShowIOSDialog(true)
      return
    }
    await promptInstall()
  }

  // Do not render if already installed, or if this browser has nothing to offer right now
  if (installed || !(canPrompt || ios)) return null

  return (
    <>
      <Button
        onClick={handleInstallClick}
        variant="outline"
        className="h-9 w-full justify-start gap-2.5 rounded-lg border-enc-line-strong bg-enc-sheet px-2.5 text-[13px] font-medium text-enc-ink-2 shadow-none hover:bg-enc-console-hover hover:text-enc-ink"
      >
        <Download className="h-4 w-4 text-enc-ink-3" strokeWidth={1.9} />
        Install the app
      </Button>

      <Dialog open={showIOSDialog} onOpenChange={setShowIOSDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-center text-xl">Install MediKarya</DialogTitle>
            <DialogDescription className="text-center pt-2 text-base">
              Progressive Web Apps on iOS must be added manually. Follow these steps:
            </DialogDescription>
          </DialogHeader>
          
          <div className="flex flex-col items-center justify-center space-y-6 py-4">
            <div className="flex items-center space-x-4 bg-slate-50 p-4 rounded-xl w-full border border-slate-100">
              <div className="bg-white p-2 rounded-lg shadow-sm border border-slate-200">
                <Share className="h-6 w-6 text-blue-500" />
              </div>
              <div className="text-slate-700">
                <span className="font-semibold block">Step 1</span>
                Tap the <strong className="font-semibold">Share</strong> button at the bottom of your screen.
              </div>
            </div>
            
            <div className="flex items-center space-x-4 bg-slate-50 p-4 rounded-xl w-full border border-slate-100">
               <div className="bg-white p-2 rounded-lg shadow-sm border border-slate-200">
                <PlusSquare className="h-6 w-6 text-slate-700" />
              </div>
              <div className="text-slate-700">
                <span className="font-semibold block">Step 2</span>
                Scroll down and tap <strong className="font-semibold">Add to Home Screen</strong>.
              </div>
            </div>
          </div>

          <Button onClick={() => setShowIOSDialog(false)} className="w-full rounded-xl">
            Got it
          </Button>
        </DialogContent>
      </Dialog>
    </>
  )
}
