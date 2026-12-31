"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { PatientCard } from "@/components/cases/patient-card"
import { FirstCaseWelcomeDialog } from "@/components/cases/first-case-welcome"
import { markWelcomed } from "@/lib/library/first-case"
import { useHeardFromClear } from "@/lib/heard-from-gate"
import { CaseInteraction } from "@/components/cases/case-interaction"
import { CaseFeedback } from "@/components/cases/case-feedback"
import { CasePageSkeleton } from "@/components/cases/case-page-skeleton"
import { FirstCaseConsentDialog, useFirstCaseConsent } from "@/components/cases/first-case-consent"
import { Button } from "@/components/ui/button"
import { 
  ArrowLeft, 
  History,
  Award,
  Clock,
  RotateCcw,
  Compass,
  TriangleAlert
} from "lucide-react"
import { getCaseAttemptHistory, type CaseAttempt } from "@/app/actions/case-attempts"
import { getTourContext } from "@/app/actions/case-progress"
import { shouldAutoTour, tourSeen, type EncounterTourConfig } from "@/lib/tour/tour-storage"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AttemptHistory } from "@/components/cases/attempt-history"
import { PRIMARY_BUTTON, SECONDARY_BUTTON, StatePanel } from "@/components/dashboard/dashboard-ui"
import { useInProgress } from "@/components/cases/use-in-progress"
import { clearInProgress } from "@/lib/simulation/resume"
import { cn } from "@/lib/utils"
import { useToast } from "@/components/ui/use-toast"
import { AlertCircle } from "lucide-react"
import { PlanNotice, type PlanBlock } from "@/components/plans/plan-notice"
import { refreshPlan, usePlan } from "@/components/plans/use-plan"
import { trackEvent } from "@/lib/clarity"
import { GUEST_CASE_IDS, caseKindOf, decide, explain } from "@/lib/plans/limits"

// The briefing before a case. It reads what the encounter has saved each time it is shown, so coming back from
// the bedside offers "Resume" without a reload.
function Briefing({ caseId, caseData, isStarting, onStart }: { caseId: string; caseData: any; isStarting: boolean; onStart: () => void }) {
  const resume = useInProgress([caseId]).get(caseId)
  return (
    <PatientCard
      patient={caseData.patient}
      caseTitle={caseData.displayTitle || caseData.title}
      caseData={caseData}
      starting={isStarting}
      onStartCase={onStart}
      resume={resume}
      onStartOver={
        resume
          ? () => {
              clearInProgress(caseId)
              onStart()
            }
          : undefined
      }
    />
  )
}

export default function CasePage() {
  const params = useParams()
  const router = useRouter()
  // ?first=1: a brand-new account sent here from the dashboard (lib/library/first-case.ts). Remembered at once, not
  // when the case has loaded, so going straight back to the dashboard never sends them here a second time.
  const search = useSearchParams()
  const firstVisit = search.get("first") === "1"
  useEffect(() => {
    if (firstVisit) markWelcomed()
  }, [firstVisit])
  // ?review=last: open the latest attempt's debrief straight away (the MedVenture result links here), not the briefing
  const reviewLast = search.get("review") === "last"
  const reviewOpened = useRef(false)
  
  // State
  const [caseStarted, setCaseStarted] = useState(false)
  const [caseData, setCaseData] = useState<any>(null)
  const [attempts, setAttempts] = useState<CaseAttempt[]>([])
  const [selectedAttempt, setSelectedAttempt] = useState<CaseAttempt | null>(null)
  const [viewingHistory, setViewingHistory] = useState(false)
  const [loading, setLoading] = useState(true)
  const [isStarting, setIsStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { toast } = useToast()
  const { hasConsented, markConsented } = useFirstCaseConsent()
  const [consentOpen, setConsentOpen] = useState(false)
  // Set when the student's plan will not open this case (see app/api/cases/[id]/start).
  const [planBlock, setPlanBlock] = useState<PlanBlock | null>(null)

  // A brand-new account's welcome, as a dialog over the briefing: once the case has loaded, and only if they have
  // not played it before. Closing it drops ?first=1 from the address, so a refresh or Back does not bring it back.
  // It waits for "How did you hear about MediKarya?", which comes first (lib/heard-from-gate.ts).
  const heardFromClear = useHeardFromClear()
  const [welcomeOpen, setWelcomeOpen] = useState(false)
  const [welcomeShown, setWelcomeShown] = useState(false)
  useEffect(() => {
    if (!firstVisit || welcomeShown || loading || !caseData || attempts.length > 0 || !heardFromClear) return
    setWelcomeOpen(true)
    setWelcomeShown(true)
  }, [firstVisit, welcomeShown, loading, caseData, attempts.length, heardFromClear])
  const closeWelcome = () => {
    setWelcomeOpen(false)
    router.replace(`/dashboard/cases/${params.id}`, { scroll: false })
  }

  // Say so on arrival, not only after Start is pressed. (The start route is what actually enforces it.)
  const planInfo = usePlan()
  useEffect(() => {
    const id = params.id as string
    if (!planInfo || planInfo.admin || !caseData || GUEST_CASE_IDS.includes(id)) return
    const decision = decide(planInfo.plan, caseKindOf(caseData), { ...planInfo, openedToday: planInfo.openedToday.includes(id) })
    if (!decision.ok) setPlanBlock({ message: explain(decision), needs: decision.needs ?? null })
  }, [planInfo, caseData, params.id])

  // The bedside screen walks a new student through itself once, on their first case: someone with no attempts on
  // any case who has not seen it on this device. It is worked out here, while the briefing is on screen.
  const [tour, setTour] = useState<EncounterTourConfig | undefined>()
  useEffect(() => {
    let cancelled = false
    getTourContext()
      .then((who) => {
        if (cancelled || !who) return
        setTour({ who: who.userId, auto: shouldAutoTour({ hasAttempts: who.hasAttempts, seen: tourSeen(who.userId) }) })
      })
      .catch(() => {
        /* no tour by itself; the ? button still works */
      })
    return () => {
      cancelled = true
    }
  }, [])

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      // Fetch case data and attempt history in parallel
      const [caseRes, attemptsData] = await Promise.all([
        fetch(`/api/cases/${params.id}`),
        getCaseAttemptHistory(params.id as string)
      ])

      if (caseRes.ok) {
        const data = await caseRes.json()
        setCaseData(data)
      } else {
        // 404: there is no such case. Anything else: it exists, we just could not get it.
        setError(caseRes.status === 404 ? 'not-found' : 'failed')
      }

      setAttempts(attemptsData)
    } catch (error) {
      console.error('Error loading case data:', error)
      setError('failed')
    } finally {
      setLoading(false)
    }
  }, [params.id])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Once, after the attempts arrive: a link with ?review=last lands on that debrief (when it has one to show)
  useEffect(() => {
    if (!reviewLast || reviewOpened.current || loading) return
    reviewOpened.current = true
    const latest = attempts[0]
    if (latest?.feedback_json) {
      setSelectedAttempt(latest)
      setViewingHistory(true)
    }
  }, [reviewLast, loading, attempts])

  const handleStartCase = async () => {
    try {
      setIsStarting(true)
      // Small delay for smoother transition feel
      await new Promise(resolve => setTimeout(resolve, 800))

      const response = await fetch(`/api/cases/${params.id}/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const body = await response.json().catch(() => ({}));

      // The plan does not open this case, or today's allowance is used: say why, and do not start.
      if (response.status === 403 || response.status === 429) {
        trackEvent("Plan_Limit_Hit", { limit_reason: body.reason ?? String(response.status) });
        setPlanBlock({ message: body.error ?? "Your plan does not include this case.", needs: body.needs ?? null });
        return;
      }
      if (!response.ok) {
        throw new Error(body.error ?? 'Failed to start case');
      }

      setPlanBlock(null);
      void refreshPlan(); // today's counts, wherever they are shown
      setCaseData(body);
      setCaseStarted(true);
    } catch (error) {
      // Not started locally as a fallback any more: that would open cases the plan does not include.
      console.error('Error starting case:', error);
      toast({
        title: "Could not start the case",
        description: error instanceof Error && error.message !== 'Failed to start case' ? error.message : "Check your connection and try again.",
        variant: "destructive",
      });
    } finally {
      setIsStarting(false)
    }
  }

  // First-ever case only: gate the real start behind a one-time consent dialog.
  const requestStartCase = () => {
    if (!hasConsented) {
      setConsentOpen(true)
      return
    }
    void handleStartCase()
  }

  const handleReviewAttempt = (attempt: CaseAttempt) => {
    if (!attempt.feedback_json) {
      toast({
        title: "No replay for this attempt",
        description: "This attempt is from before replays were saved. Try the case again and your next attempt can be replayed.",
        variant: "destructive"
      })
      return
    }
    setSelectedAttempt(attempt)
    setViewingHistory(true)
  }

  const handleExitReplay = () => {
    setViewingHistory(false)
    setSelectedAttempt(null)
  }

  if (loading) {
    return <CasePageSkeleton />
  }

  if (!caseData) {
    const missing = error === 'not-found'
    return (
      <div className="min-h-screen bg-enc-desk">
        <StatePanel
          icon={missing ? <Compass className="h-6 w-6" strokeWidth={1.6} /> : <TriangleAlert className="h-6 w-6" strokeWidth={1.6} />}
          title={missing ? "That case is not here" : "We could not load this case"}
          actions={
            <>
              {!missing && (
                <Button onClick={() => loadData()} className={PRIMARY_BUTTON}>
                  <RotateCcw className="h-4 w-4" strokeWidth={1.9} />
                  Try again
                </Button>
              )}
              <Button variant={missing ? "default" : "outline"} onClick={() => router.push("/dashboard/cases")} className={missing ? PRIMARY_BUTTON : SECONDARY_BUTTON}>
                <ArrowLeft className="h-4 w-4" strokeWidth={1.9} />
                Case library
              </Button>
            </>
          }
        >
          {missing ? "The link may be old, or the case may have been taken down." : "Check your connection and try again. Anything you have saved is unaffected."}
        </StatePanel>
      </div>
    )
  }

  // --- REPLAY STATE ---
  if (viewingHistory && selectedAttempt) {
    return (
      <CaseFeedback
        feedback={selectedAttempt.feedback_json}
        caseData={caseData}
        orderedTests={[]} // Historical review doesn't need to rebuild active test lists
        onExit={handleExitReplay}
        onReset={() => {
          setViewingHistory(false)
          setSelectedAttempt(null)
          requestStartCase()
        }}
        mode="history"
      />
    )
  }

  // --- ACTIVE SIMULATION STATE ---
  if (caseStarted) {
    return (
      <CaseInteraction
        caseData={caseData}
        tour={tour}
        onExit={() => {
          setCaseStarted(false)
          loadData() // Reload history after completion
        }}
      />
    )
  }

  // --- PRE-START STATE ---
  const latestAttempt = attempts.length > 0 ? attempts[0] : null;

  return (
    <div className="min-h-screen bg-enc-desk pb-20">
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <div className="max-w-3xl mx-auto space-y-6">
          <Button
            variant="ghost"
            onClick={() => router.push("/dashboard/cases")}
            className="-ml-2 h-9 gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-enc-ink-2 hover:bg-enc-console hover:text-enc-ink"
          >
            <ArrowLeft className="h-4 w-4" />
            Case library
          </Button>

          {planBlock && <PlanNotice block={planBlock} />}

          <Briefing caseId={params.id as string} caseData={caseData} isStarting={isStarting} onStart={requestStartCase} />

          <AttemptHistory attempts={attempts} onReview={handleReviewAttempt} />
        </div>
      </div>
      <FirstCaseWelcomeDialog
        open={welcomeOpen}
        onSeePatient={() => {
          // it carries the first-case note, so Start goes straight in afterwards
          markConsented()
          closeWelcome()
        }}
        onDismiss={closeWelcome}
      />
      <FirstCaseConsentDialog
        open={consentOpen}
        onCancel={() => setConsentOpen(false)}
        onAgree={() => {
          markConsented()
          setConsentOpen(false)
          void handleStartCase()
        }}
      />
    </div>
  )
}
