"use client"

// Notes where this browser's first visit came from, once (lib/signup-source.ts). Imported by LayoutClient so it runs
// on the first page load, whichever page that is, before the app changes pages without a reload (which would lose
// document.referrer). Never overwritten: the first visit is the one that counts.

import { encodeFirstVisit, firstVisitFrom, FIRST_VISIT_COOKIE, FIRST_VISIT_MAX_AGE_DAYS } from "@/lib/signup-source"

function noteFirstVisit() {
  try {
    if (document.cookie.split("; ").some((c) => c.startsWith(`${FIRST_VISIT_COOKIE}=`))) return
    const visit = firstVisitFrom({
      referrer: document.referrer,
      search: location.search,
      pathname: location.pathname,
      ownHost: location.hostname,
      now: Date.now(),
    })
    const secure = location.protocol === "https:" ? "; Secure" : ""
    document.cookie = `${FIRST_VISIT_COOKIE}=${encodeFirstVisit(visit)}; Path=/; Max-Age=${FIRST_VISIT_MAX_AGE_DAYS * 86_400}; SameSite=Lax${secure}`
  } catch {
    /* cookies blocked: we simply do not learn where this visit came from */
  }
}

if (typeof window !== "undefined") noteFirstVisit()
