"use client"

// Hands this browser's first visit (lib/first-visit-client.ts) to the signed-in account, once per browser and
// account: after the server says "done", this browser never asks again for that account.

import { useEffect } from "react"
import { useUser } from "@clerk/nextjs"
import { syncFirstVisit } from "@/app/actions/signup-source"

const SYNCED = "mk_first_visit_synced"

export function FirstVisitSync() {
  const { isLoaded, user } = useUser()
  const id = user?.id

  useEffect(() => {
    if (!isLoaded || !id) return
    try {
      if (localStorage.getItem(SYNCED) === id) return
    } catch {
      return // storage blocked: skip rather than ask on every page
    }
    let gone = false
    syncFirstVisit()
      .then((status) => {
        if (!gone && status === "done") localStorage.setItem(SYNCED, id)
      })
      .catch(() => {
        /* tried again on a later visit */
      })
    return () => {
      gone = true
    }
  }, [isLoaded, id])

  return null
}
