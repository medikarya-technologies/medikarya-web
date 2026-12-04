"use client"

// The simulation encounter: the orchestrator for cases that carry the
// simulation core. Legacy cases never reach this file — CaseInteraction only
// delegates here when `isSimulationCase(caseData)`.
//
//   Triage → History → Examination → Vitals → ECG (interpret first) → Labs
//   → Deterioration → Intervene → Ranked Differential → Management
//   → Debrief (Clinical + Independent) → Reinforcement
//
// The bedside rail (vitals + Lead II + clock) stays on screen throughout; the
// event log is the single source of truth for everything that happens.

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { AlertTriangle, ClipboardList, FlaskConical, Loader2, MessageSquare, Siren, Stethoscope, X, Activity, Brain, Hand } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"

import { evaluateSimulation } from "@/app/actions/evaluate"
import { patientReplyForHistory } from "@/engine/chatHistory"
import { selectReinforcement } from "@/lib/simulation/reinforcement"
import { formatClock, type ClinicalEvent, type EventOf } from "@/lib/simulation/encounter-events"
import type { SimulationCaseConfig } from "@/lib/simulation/case-schema"
import { markTourSeen, type EncounterTourConfig } from "@/lib/tour/tour-storage"
import { interventionsForCase } from "@/lib/simulation/intervention-catalog"
import { assessVitals } from "@/lib/simulation/vitals-assess"
import { alarmLabel } from "@/lib/simulation/vitals-assess"
import { interpretationFor, isResultReady, isRevealed, listOrders } from "@/lib/simulation/case-resolvers"

import dynamic from "next/dynamic"
import { AIPatientChat } from "./ai-patient-chat"
import { BedsidePatientRail, useLiveVitals } from "./bedside-patient-rail"
import { CaseFeedback } from "./case-feedback"
import { CaseQuiz } from "./case-quiz"
import { ClinicalEventProvider, useClinicalEvents } from "./clinical-event-manager"
import { DiagnosisSubmission, DifferentialSlots, type RankedAssessment } from "./diagnosis-submission"
import { EmergencyInterveneModal } from "./emergency-intervene-modal"
import { EventResultBanner } from "./event-result-banner"
import { EncounterTour } from "./encounter-tour"
import { ReportProblemDialog } from "./report-problem"
import { MonitorSoundDriver } from "./monitor-sound"
import { EncounterTopBar, MobileTabBar, WorkspaceHeader, type TabDef, type TabId } from "./encounter-chrome"
import { PatientPortrait } from "./patient-portrait"
import { usePatientAppearance } from "./use-patient-appearance"
import { NurseAlertBanner } from "./nurse-alert-banner"
import { trackMetaEvent } from "@/lib/meta-pixel"
import { hideCookieBannerForCase } from "@/components/privacy/cookie-consent"
import { stepForEvent } from "@/lib/try-funnel"
import { recordTryStep } from "@/lib/try-funnel-client"
import { SimulationExamConsole } from "./simulation-exam-console"
import { SimulationInvestigations } from "./simulation-investigations"

// The nursing screens (lib/training): only a nursing or assessment case draws them, so an MBBS student never downloads
// them. The handover form is asked for as soon as a nursing case opens (below), so it is there before the tab is.
const loadHandover = () => import("@/components/training/nursing-handover-form")
const NursingHandoverForm = dynamic(() => loadHandover().then((m) => m.NursingHandoverForm), { ssr: false })
const NursingDebrief = dynamic(() => import("@/components/training/nursing-debrief").then((m) => m.NursingDebrief), { ssr: false })
const AssessmentCaseDone = dynamic(() => import("@/components/training/nursing-debrief").then((m) => m.AssessmentCaseDone), { ssr: false })
const CallDoctorButton = dynamic(() => import("@/components/training/call-doctor").then((m) => m.CallDoctorButton), { ssr: false })

// A nurse at the bedside (lib/training): no investigations to order (a nurse's marks are what was done and when, and the
// handover), the tabs in nursing words, and a nurse's first words to the patient rather than a doctor's history.
const NURSE_TABS: Partial<Record<TabId, { label: string; short?: string }>> = {
  history: { label: "Talk" },
  exam: { label: "Check" },
  diagnose: { label: "Handover" },
}
const NURSE_OPENERS = ["I'm the nurse looking after you. How are you feeling right now?", "When did this start?"]
// when a relative answers for a patient who cannot (speaksForSelf below)
const NURSE_OPENERS_RELATIVE = ["I'm the nurse. Tell me what happened.", "When did this start?"]

type Tab = TabId

interface ChatMessage {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: Date
}

const TABS: TabDef[] = [
  { id: "history", label: "History", icon: MessageSquare },
  { id: "exam", label: "Examine", icon: Hand },
  { id: "tests", label: "Investigations", short: "Tests", icon: FlaskConical },
  { id: "diagnose", label: "Diagnose", icon: Stethoscope },
]

// ── Small hooks ─────────────────────────────────────────────────────────────

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const mq = window.matchMedia(query)
      mq.addEventListener("change", notify)
      return () => mq.removeEventListener("change", notify)
    },
    () => window.matchMedia(query).matches,
    () => false
  )
}

/** ?simSpeed=10 fast-forwards the clock. Inert in production builds. */
function readSimSpeed(): number | undefined {
  if (process.env.NODE_ENV === "production" || typeof window === "undefined") return undefined
  const raw = new URLSearchParams(window.location.search).get("simSpeed")
  const n = raw ? Number(raw) : NaN
  return Number.isFinite(n) && n > 0 ? Math.min(n, 120) : undefined
}

type AssessmentDraft = { slots: string[]; reasoning: string; management: string }
// One shared empty draft, so a play with nothing typed yet hands the form the same arrays on every render
const EMPTY_DRAFT: AssessmentDraft = { slots: ["", "", ""], reasoning: "", management: "" }

interface UiSaved {
  chat: ChatMessage[]
  feedback: any | null
  showQuiz: boolean
  assessmentDraft?: AssessmentDraft
  /** Generated quiz for classically scored cases; rubric cases derive theirs from the result. */
  quizData?: any
  /**
   * A random id for this play of the case, kept with it so a resume or refresh is the same play. Only analytics use
   * it (CaseStarted / CaseCompleted counted once each); it says nothing about the case or the student.
   */
  playId: string
}

function newPlayId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  }
}

function readUi(key: string): UiSaved {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) ?? "null")
    if (parsed && Array.isArray(parsed.chat)) {
      const draft = parsed.assessmentDraft
      const assessmentDraft = draft && typeof draft === "object"
        ? {
            slots: Array.isArray(draft.slots)
              ? [0, 1, 2].map((i) => typeof draft.slots[i] === "string" ? draft.slots[i] : "")
              : ["", "", ""],
            reasoning: typeof draft.reasoning === "string" ? draft.reasoning : "",
            management: typeof draft.management === "string" ? draft.management : "",
          }
        : undefined
      const playId = typeof parsed.playId === "string" && parsed.playId ? parsed.playId : newPlayId()
      return { chat: parsed.chat, feedback: parsed.feedback ?? null, showQuiz: !!parsed.showQuiz, quizData: parsed.quizData, assessmentDraft, playId }
    }
  } catch {
    /* fall through */
  }
  return { chat: [], feedback: null, showQuiz: false, playId: newPlayId() }
}

// ── Public entry ────────────────────────────────────────────────────────────

interface SimulationInteractionProps {
  caseData: any
  onExit: () => void
  guestId?: string
  /** How to walk the student through this screen (see lib/tour/tour-storage.ts). */
  tour?: EncounterTourConfig
}

export function SimulationInteraction({ caseData, onExit, guestId, tour }: SimulationInteractionProps) {
  const caseId: string = caseData.id
  const storageKey = `medikarya-sim-${caseId}`
  const uiKey = `medikarya-sim-ui-${caseId}`

  const [ui, setUi] = useState<UiSaved>(() => readUi(uiKey))
  const speed = useMemo(readSimSpeed, [])
  // The walkthrough starts open when it is due, from the first render: the clock below never starts before it is done.
  const [tourOpen, setTourOpen] = useState(() => !!tour?.auto && readUi(uiKey).feedback === null)
  // Reporting a problem never costs time either: the clock waits while the dialog is open.
  const [reportOpen, setReportOpen] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(uiKey, JSON.stringify(ui))
    } catch {
      /* ignore */
    }
  }, [ui, uiKey])

  return (
    <ClinicalEventProvider
      config={caseData as SimulationCaseConfig}
      caseData={caseData}
      storageKey={storageKey}
      timeScaleOverride={speed}
      frozen={ui.feedback !== null || tourOpen || reportOpen}
    >
      <Encounter caseData={caseData} onExit={onExit} guestId={guestId} ui={ui} setUi={setUi} uiKey={uiKey} speed={speed} onTour={() => setTourOpen(true)} reportOpen={reportOpen} onReportOpenChange={setReportOpen} />
      <EncounterTour
        open={tourOpen}
        onClose={() => {
          setTourOpen(false)
          if (tour?.who) markTourSeen(tour.who)
        }}
      />
    </ClinicalEventProvider>
  )
}

// ── The encounter ───────────────────────────────────────────────────────────

interface EncounterProps extends SimulationInteractionProps {
  ui: UiSaved
  setUi: React.Dispatch<React.SetStateAction<UiSaved>>
  uiKey: string
  speed?: number
  onTour: () => void
  reportOpen: boolean
  onReportOpenChange: (open: boolean) => void
}

function Encounter({ caseData, onExit, guestId, ui, setUi, uiKey, speed, onTour, reportOpen, onReportOpenChange }: EncounterProps) {
  const { config, engine, events, now, getNow, actions, isExpired, patient, resumedAt, reset } = useClinicalEvents()
  const { toast } = useToast()
  const isDesktop = useMediaQuery("(min-width: 1024px)")

  // A case only shows what it defines: no examination findings means no Examine tab, and no
  // bedside treatments means no INTERVENE button, rather than controls that lead nowhere.
  const isClassic = config.scoring_mode === "classic"
  // The training area (/training, lib/training/catalog.ts): a nurse ends with a handover, not a diagnosis, and an
  // assessment case keeps its result back for the report.
  const nursing = caseData.track === "nursing"
  const assessment = caseData.assessment === true
  useEffect(() => {
    if (nursing) loadHandover().catch(() => {})
  }, [nursing])
  const hasTray = useMemo(() => interventionsForCase(config).length > 0, [config])
  const tabs = useMemo(
    () =>
      TABS.filter((t) => (t.id !== "exam" || (config.examination?.length ?? 0) > 0) && !(nursing && t.id === "tests")).map((t) =>
        nursing ? { ...t, ...NURSE_TABS[t.id], ...(t.id === "diagnose" ? { icon: ClipboardList } : {}) } : t
      ),
    [config, nursing]
  )
  const appearance = usePatientAppearance()

  const [tab, setTab] = useState<Tab>("history")
  const [interveneOpen, setInterveneOpen] = useState(false)
  const [differentialOpen, setDifferentialOpen] = useState(false)
  const [monitorOpen, setMonitorOpen] = useState(false)
  const [evaluating, setEvaluating] = useState(false)
  // Set while an event's Round 2 hands over to the event result, so the debrief does not flash on the way
  const [leavingForEvent, setLeavingForEvent] = useState(false)
  const pendingQuestion = useRef<string | null>(null)

  // ── Diagnosis form state — lifted here so it survives tab switches ──────
  // If the student types their differential, switches to History, then comes
  // back, their work must still be there. Keeping it in a child that
  // unmounts on every tab change loses it.
  // The response draft lives beside the event log (ui, saved to this browser) so refreshes, network failures, and tab
  // changes cannot make students re-enter a final assessment. It is kept ONLY there, and each keystroke writes it in
  // the same update: it used to be copied in by an effect after every keystroke, a second render per key, and keys
  // arriving faster than renders (a paste, autocorrect, a fast typist) chained those into React's "Maximum update
  // depth exceeded".
  const draft = ui.assessmentDraft ?? EMPTY_DRAFT
  const diagSlots = draft.slots
  const diagReasoning = draft.reasoning
  const diagManagement = draft.management
  const setDraft = useCallback(
    <K extends keyof AssessmentDraft>(key: K, action: React.SetStateAction<AssessmentDraft[K]>) =>
      setUi((prev) => {
        const current = prev.assessmentDraft ?? EMPTY_DRAFT
        const value = typeof action === "function" ? (action as (old: AssessmentDraft[K]) => AssessmentDraft[K])(current[key]) : action
        return value === current[key] ? prev : { ...prev, assessmentDraft: { ...current, [key]: value } }
      }),
    [setUi]
  )
  const setDiagSlots = useCallback((action: React.SetStateAction<string[]>) => setDraft("slots", action), [setDraft])
  const setDiagReasoning = useCallback((action: React.SetStateAction<string>) => setDraft("reasoning", action), [setDraft])
  const setDiagManagement = useCallback((action: React.SetStateAction<string>) => setDraft("management", action), [setDraft])

  // The LIVE encounter sizes itself to exactly `100dvh` and every panel scrolls internally —
  // the page itself is never meant to scroll there. Some browser/OS combinations compute
  // `100dvh` a little tall against nested flex layouts (most visible on the Diagnose tab,
  // which nests a scrollable region plus a sticky footer inside it), leaving the outer page
  // a few dozen pixels taller than the real viewport and scrollable into blank space below
  // the UI. Locking body scroll while the live encounter is showing makes that impossible
  // regardless of the exact `dvh` rounding a given browser produces.
  //
  // This component never unmounts when the encounter ends — `feedback` just flips from null
  // to set and the SAME `Encounter` instance renders the debrief screens below instead. Those
  // screens are NOT `dvh`-constrained (they're a normal `min-h-screen` page that's often
  // taller than one viewport, e.g. "Tests You Should Have Considered" near the bottom of a
  // long step), so they need the page to scroll normally. The lock has to release the moment
  // `feedback` is set, not just on unmount, or a debrief step taller than the viewport
  // becomes permanently unreachable.
  useEffect(() => {
    if (ui.feedback) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [ui.feedback])

  const feedback = ui.feedback
  const p = caseData.patient
  const speaksForSelf: boolean = caseData.ai_role?.can_speak_for_self !== false
  const speaker: string = caseData.ai_role?.speaker ?? "parent"

  // ── Analytics: the encounter is open and playable ─────────────────────
  // Keyed by the play, so a resume, a refresh or React running this twice counts it once. Mounting straight into an
  // old result is not a start. No case or clinical detail goes with it.
  const analyticsSurface = typeof window !== "undefined" && window.location.pathname.startsWith("/try") ? "try" : "dashboard"
  useEffect(() => {
    // Whatever the result, the case now fills the screen: the cookie banner must not sit on its controls.
    hideCookieBannerForCase()
    if (feedback) return
    trackMetaEvent("CaseStarted", ui.playId, { surface: analyticsSurface })
    recordTryStep("started", ui.playId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui.playId])

  // The /try funnel's milestones: a first answer, exam and test order (lib/try-funnel.ts). Only on /try; only the
  // fact that it happened, never what was asked or ordered.
  useEffect(() => {
    for (const event of events) {
      const step = stepForEvent(event.type)
      if (step) recordTryStep(step, ui.playId)
    }
  }, [events, ui.playId])

  // ── Resume notice ─────────────────────────────────────────────────────
  useEffect(() => {
    if (resumedAt !== null && !feedback) {
      toast({ title: "Encounter resumed", description: `Picking up at ${formatClock(resumedAt)}.`, duration: 3500 })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Results becoming ready ────────────────────────────────────────────
  const orders = useMemo(() => listOrders(events), [events])
  const notified = useRef<Set<string> | null>(null)
  if (notified.current === null) {
    // Anything already ready when we mount (a resumed encounter) is not news.
    notified.current = new Set(orders.filter((o) => isResultReady(config, o, now)).map((o) => o.key))
  }
  useEffect(() => {
    for (const order of orders) {
      if (!notified.current!.has(order.key) && isResultReady(config, order, now)) {
        notified.current!.add(order.key)
        toast({ title: "Result ready", description: order.testName, duration: 4000 })
      }
    }
  }, [orders, now, config, toast])

  const readyUnread = orders.filter((o) => isResultReady(config, o, now) && interpretationFor(events, o) === undefined && !isRevealed(events, o)).length
  const pending = orders.filter((o) => !isResultReady(config, o, now)).length
  const tabDefs = useMemo<TabDef[]>(
    () =>
      tabs.map((t) =>
        t.id !== "tests"
          ? t
          : readyUnread > 0
            ? { ...t, badge: { count: readyUnread, tone: "ok", title: "Results ready to read" } }
            : pending > 0
              ? { ...t, badge: { count: pending, tone: "warn", title: "Results pending" } }
              : t
      ),
    [tabs, readyUnread, pending]
  )

  // ── Milestones this attempt just earned ───────────────────────────────
  // Said once: the list is emptied afterwards, so opening the debrief again later does not repeat it.
  useEffect(() => {
    const earned: Array<{ id: string; title: string; detail: string }> | undefined = ui.feedback?.milestones
    if (!earned || earned.length === 0) return
    toast({
      title: earned.length === 1 ? "Milestone reached" : "Milestones reached",
      description: earned.length === 1 ? `${earned[0].title}. ${earned[0].detail}` : earned.map((m) => m.title).join(" · "),
      duration: 7000,
    })
    setUi((prev) => (prev.feedback ? { ...prev, feedback: { ...prev.feedback, milestones: [] } } : prev))
  }, [ui.feedback, toast, setUi])

  // ── Time is up: only the assessment is left ───────────────────────────
  useEffect(() => {
    if (isExpired && !feedback) {
      setTab("diagnose")
      setInterveneOpen(false)
    }
  }, [isExpired, feedback])

  // ── Chat → HISTORY_TAKEN ──────────────────────────────────────────────
  const handleChatMessage = useCallback(
    (message: ChatMessage) => {
      setUi((prev) => (prev.chat.some((m) => m.id === message.id) ? prev : { ...prev, chat: [...prev.chat, message] }))
      if (message.role === "user") {
        pendingQuestion.current = message.content
      } else if (message.id !== "welcome" && pendingQuestion.current !== null) {
        // A failed request shows a retry prompt in the chat. Keep the student's
        // question for history scoring, but never store that prompt as patient evidence.
        actions.takeHistory(pendingQuestion.current, patientReplyForHistory(message.id, message.content))
        pendingQuestion.current = null
      }
    },
    [actions, setUi]
  )

  // ── Submission ────────────────────────────────────────────────────────
  const submit = async (assessment: RankedAssessment) => {
    if (evaluating) return
    setEvaluating(true)
    actions.submitAssessment(assessment)
    recordTryStep("submitted", ui.playId)
    const finalEvents = [...engine.events]
    const timeTaken = Math.round(getNow())

    let result: any
    try {
      result = await evaluateSimulation(finalEvents, caseData, timeTaken, guestId)
    } catch (error) {
      // A local phrase-based result can disagree with semantic examiner marking.
      // Keep every encounter on this device so the student can retry once connected.
      console.error("Server scoring failed", error)
      toast({
        title: "Couldn't score your encounter",
        description: "Your work is saved on this device. Check your connection and submit again for examiner marking.",
        variant: "destructive",
        duration: 7000,
      })
      setEvaluating(false)
      return
    }
    setUi((prev) => ({ ...prev, feedback: result }))
    setEvaluating(false)
    // The one place a play really finishes (a debrief shown again later is not a completion). Only the fact goes to
    // Meta: no score, case or answer.
    trackMetaEvent("CaseCompleted", ui.playId, { surface: analyticsSurface })
    recordTryStep("finished", ui.playId)
    // Round 2 of an event (opened from the challenge with ?event=medventure) ends on the event's result screen, not
    // the debrief; the debrief stays saved here for later. A provisional score does not count for the event, so that
    // student stays on the debrief, which tells them to try again.
    if (!result?.provisional && new URLSearchParams(window.location.search).get("event") === "medventure") {
      setLeavingForEvent(true)
      window.location.assign("/medventure/results")
      return
    }
    // Start the classic quiz in the background, as the classic flow does, so it is ready by the time it is wanted.
    // Training cases have no quiz.
    if (isClassic && !nursing && !assessment) startClassicQuiz(result, 3000)
  }

  // ── Reinforcement ─────────────────────────────────────────────────────
  // Rubric cases draw their questions from the case's own bank, by knowledge gap. A classic case
  // gets generated questions from its result, exactly as the classic flow does.
  // The case as the debrief needs it: what was played, plus the answers that came back with the result (the
  // diagnosis as its title, the discussion, the walkthrough, the question bank). See lib/cases/views.ts.
  const debriefCase = useMemo(() => (feedback?.debrief ? { ...caseData, ...feedback.debrief } : caseData), [caseData, feedback])

  const quiz = useMemo(() => {
    const sim = feedback?.simulation
    if (!sim || isClassic) return null
    const labels: Record<string, string> = {}
    for (const e of [sim.reasoningError, ...(sim.otherErrors ?? [])]) if (e) labels[e.knowledgeGap] = e.title
    return selectReinforcement(debriefCase, sim.knowledgeGaps ?? [], labels, 5)
  }, [feedback, debriefCase, isClassic])
  // One stable promise: CaseQuiz subscribes to it in an effect keyed on identity.
  const quizPromise = useMemo(() => (quiz ? Promise.resolve(quiz) : null), [quiz])

  const classicQuizRef = useRef<Promise<any> | null>(null)
  const startClassicQuiz = useCallback(
    (result: any, delayMs = 0) => {
      if (classicQuizRef.current) return classicQuizRef.current
      const { simulation: _omitted, ...forQuiz } = result
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 45_000)
      classicQuizRef.current = new Promise((resolve) => setTimeout(resolve, delayMs))
        .then(() =>
          fetch("/api/quiz/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ feedback: forQuiz, caseId: caseData?.id, orderedTestNames: orders.map((o) => o.testName) }),
            signal: controller.signal,
          })
        )
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Quiz API returned ${r.status}`))))
        .then((data) => {
          clearTimeout(timeout)
          setUi((prev) => ({ ...prev, quizData: data }))
          return data
        })
        .catch((err) => {
          clearTimeout(timeout)
          console.error("Background quiz generation failed:", err)
          return { questions: [], knowledgeGaps: [] }
        })
      return classicQuizRef.current
    },
    [caseData, orders, setUi]
  )

  const clearAndReload = () => {
    try {
      localStorage.removeItem(uiKey)
    } catch {
      /* ignore */
    }
    reset()
  }

  // ── Debrief & quiz ────────────────────────────────────────────────────
  if (leavingForEvent) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-enc-desk p-6 text-center">
        <div>
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-brand-600" />
          <h3 className="mt-4 text-[17px] font-semibold text-enc-ink">Round 2 is done</h3>
          <p className="mt-1 text-[13px] text-enc-ink-2">Opening your result…</p>
        </div>
      </div>
    )
  }

  if (feedback && ui.showQuiz && (quiz || isClassic)) {
    // A refresh can land straight on the quiz: reuse the saved questions, or generate them now.
    // The ref guard makes this safe to reach more than once.
    const classicPromise = isClassic
      ? (classicQuizRef.current ??
        (ui.quizData ? (classicQuizRef.current = Promise.resolve(ui.quizData)) : startClassicQuiz(feedback)))
      : null
    return (
      <CaseQuiz
        quizPromise={isClassic ? classicPromise : quizPromise}
        caseData={debriefCase}
        caseScore={feedback.score ?? 0}
        caseTitle={caseData.displayTitle || caseData.title}
        onComplete={async (results) => {
          try {
            await fetch("/api/quiz/save", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ caseId: caseData.id, quizResults: results }),
            })
          } catch (e) {
            console.error("Failed to save quiz results:", e)
          }
        }}
        onSkip={() => setUi((prev) => ({ ...prev, showQuiz: false }))}
        onExit={onExit}
        onViewFeedback={() => setUi((prev) => ({ ...prev, showQuiz: false }))}
        onReset={clearAndReload}
        guestMode={!!guestId}
      />
    )
  }

  const reportDialog = (
    <ReportProblemDialog open={reportOpen} onOpenChange={onReportOpenChange} caseId={caseData.id} place={feedback ? "debrief" : "encounter"} clockSeconds={now} tab={tab} guestId={guestId} />
  )

  if (feedback && assessment) {
    return (
      <>
        <AssessmentCaseDone caseId={caseData.id} feedback={feedback} onExit={onExit} onRetry={clearAndReload} />
        {reportDialog}
      </>
    )
  }
  if (feedback && nursing) {
    return (
      <>
        <NursingDebrief feedback={feedback} onExit={onExit} onReset={clearAndReload} />
        {reportDialog}
      </>
    )
  }

  if (feedback) {
    return (
      <>
        {feedback.unsaved && (
          <div className="bg-amber-100 px-4 py-2 text-center text-xs font-medium text-amber-900">
            We couldn&apos;t reach the server, so this result was scored on your device and hasn&apos;t been saved.
          </div>
        )}
        {!guestId && <EventResultBanner caseId={caseData?.id} />}
        <CaseFeedback
          feedback={feedback}
          caseData={debriefCase}
          orderedTests={[]}
          onExit={onExit}
          onReset={clearAndReload}
          onQuizStart={() => {
            if (isClassic && !ui.quizData) startClassicQuiz(feedback)
            setUi((prev) => ({ ...prev, showQuiz: true }))
          }}
          guestMode={!!guestId}
          onReport={() => onReportOpenChange(true)}
        />
        {reportDialog}
      </>
    )
  }

  // ── The encounter ─────────────────────────────────────────────────────
  // Only a brief the case itself writes: the patient card beside the tabs already says who they are and why they came.
  const objective: string | undefined = typeof caseData.objective === "string" && caseData.objective.trim() ? caseData.objective : undefined
  const initialDifferential = ((): string[] => {
    const last = [...events].reverse().find((e): e is EventOf<"DIFFERENTIAL_SUBMITTED"> => e.type === "DIFFERENTIAL_SUBMITTED")
    return last?.ranked ?? []
  })()

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-enc-desk font-sans text-enc-ink">
      <EncounterTopBar
        title={caseData.displayTitle || caseData.title}
        subtitle={[nursing ? "You are the nurse" : caseData.category, caseData.setting].filter(Boolean).join(" · ")}
        portrait={
          <PatientPortrait
            persona={appearance.persona}
            look={appearance.look}
            variant="face"
            label={p.name}
            className="h-9 w-9 overflow-hidden rounded-full ring-1 ring-enc-line-strong"
          />
        }
        showIntervene={hasTray}
        critical={patient.stability === "critical"}
        disabled={isExpired}
        onIntervene={() => setInterveneOpen(true)}
        onExit={onExit}
        onTour={onTour}
        onReport={() => onReportOpenChange(true)}
        beforeIntervene={nursing && typeof caseData.nurse_call === "string" ? <CallDoctorButton action={caseData.nurse_call} disabled={isExpired} place="top" /> : undefined}
      />

      <NurseAlertBanner onIntervene={hasTray ? () => setInterveneOpen(true) : undefined} />

      {isExpired && (
        <div className="flex shrink-0 items-center gap-2 border-b border-enc-warn/30 bg-enc-warn-soft px-5 py-2 text-[13px] text-enc-warn">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            <span className="font-semibold">Time is up.</span> The encounter has ended: commit to your assessment.
          </span>
        </div>
      )}

      {/* ── Body ────────────────────────────────────────────────────── */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {isDesktop && (
          <div className="w-[340px] shrink-0 overflow-y-auto border-r border-enc-line-strong bg-enc-console" style={{ scrollbarWidth: "thin" }} data-lenis-prevent>
            <BedsidePatientRail onOpenDifferential={nursing ? undefined : () => setDifferentialOpen(true)} />
          </div>
        )}

        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {!isDesktop && <CompactVitals onOpen={() => setMonitorOpen(true)} />}

          <WorkspaceHeader brief={objective} tabs={tabDefs} active={tab} onChange={setTab} isExpired={isExpired} />

          <div className="min-h-0 flex-1 overflow-hidden">
            {/* All tab panels stay mounted. Toggling visibility (not unmounting) means:
                1. The Diagnose scroll container always has correct flex height.
                2. Typed form values are not lost when the student switches tabs. */}
            <div className={cn("h-full", tab !== "history" && "hidden")}>
              <AIPatientChat
                variant="bedside"
                caseData={caseData}
                onMessageSent={handleChatMessage as any}
                icebreakers={nursing ? (speaksForSelf ? NURSE_OPENERS : NURSE_OPENERS_RELATIVE) : undefined}
                chatHistory={ui.chat as any}
                currentCondition={{ observation: appearance.observation, consciousness: patient.consciousness }}
                patientName={speaksForSelf ? p.name : `${String(speaker).charAt(0).toUpperCase()}${String(speaker).slice(1)} of ${p.name}`}
                patientAvatar={
                  speaksForSelf ? (
                    <PatientPortrait
                      persona={appearance.persona}
                      look={appearance.look}
                      variant="face"
                      label={p.name}
                      className="h-8 w-8 overflow-hidden rounded-full ring-1 ring-enc-line-strong"
                    />
                  ) : undefined
                }
              />
            </div>
            {tab === "exam" && <div className="h-full"><SimulationExamConsole /></div>}
            <div className={cn("h-full", tab !== "tests" && "hidden")}>
              <SimulationInvestigations />
            </div>
            <div className={cn("h-full", tab !== "diagnose" && "hidden")}>
              {nursing ? (
                <NursingHandoverForm
                  concern={diagSlots[0] ?? ""}
                  setConcern={(v) => setDiagSlots((prev) => [v, prev[1] ?? "", prev[2] ?? ""])}
                  sbar={diagReasoning}
                  setSbar={setDiagReasoning}
                  plan={diagManagement}
                  setPlan={setDiagManagement}
                  isLoading={evaluating}
                  expired={isExpired}
                  onSubmit={submit}
                />
              ) : (
              <DiagnosisSubmission
                orderedTests={[]}
                testResults={[]}
                chatHistory={[]}
                onSubmit={() => {}}
                ranked={{
                  questionCount: events.filter((e) => e.type === "HISTORY_TAKEN").length,
                  testCount: orders.length,
                  resultCount: orders.filter((o) => isResultReady(config, o, now)).length,
                  initialDifferential,
                  isLoading: evaluating,
                  expired: isExpired,
                  onSubmit: submit,
                  // Persisted form state — survives tab switches
                  slots: diagSlots,
                  setSlots: setDiagSlots,
                  reasoning: diagReasoning,
                  setReasoning: setDiagReasoning,
                  management: diagManagement,
                  setManagement: setDiagManagement,
                }}
              />
              )}
            </div>
          </div>
        </main>
      </div>

      <MobileTabBar
        tabs={tabDefs}
        active={tab}
        onChange={setTab}
        isExpired={isExpired}
        beforeLast={nursing && typeof caseData.nurse_call === "string" ? <CallDoctorButton action={caseData.nurse_call} disabled={isExpired} place="dock" /> : undefined}
      />

      {/* ── Overlays ────────────────────────────────────────────────── */}
      {reportDialog}
      <MonitorSoundDriver />
      {hasTray && <EmergencyInterveneModal open={interveneOpen} onOpenChange={setInterveneOpen} />}

      <Dialog open={differentialOpen} onOpenChange={setDifferentialOpen}>
        <DifferentialDialogBody
          initial={initialDifferential}
          onSave={(ranked) => {
            actions.submitDifferential(ranked)
            setDifferentialOpen(false)
            toast({ title: "Differential recorded", description: "You can revise it at any time.", duration: 2500 })
          }}
        />
      </Dialog>

      {!isDesktop && (
        <Sheet open={monitorOpen} onOpenChange={setMonitorOpen}>
          <SheetContent side="bottom" className="flex h-[88vh] flex-col overflow-hidden rounded-t-2xl bg-enc-console p-0">
            <SheetHeader className="shrink-0 border-b border-enc-line-strong px-4 py-3">
              <SheetTitle className="text-left text-[15px] font-semibold text-enc-ink">Patient and monitor</SheetTitle>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto" data-lenis-prevent>
              {monitorOpen && (
                <BedsidePatientRail
                  onOpenDifferential={nursing ? undefined : () => {
                    setMonitorOpen(false)
                    setDifferentialOpen(true)
                  }}
                />
              )}
            </div>
          </SheetContent>
        </Sheet>
      )}

      {speed && (
        <div className="fixed bottom-16 left-2 z-50 rounded bg-black/70 px-2 py-1 font-mono text-[10px] text-white md:bottom-2">simSpeed ×{speed}</div>
      )}

      {evaluating && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-enc-scrim/50 backdrop-blur-[2px]">
          <div className="mx-4 w-full max-w-sm rounded-2xl border border-enc-line bg-enc-sheet p-8 text-center shadow-2xl">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-brand-600" />
            <h3 className="mt-4 text-[17px] font-semibold text-enc-ink">Reviewing your encounter</h3>
            <p className="mt-1 text-[13px] text-enc-ink-2">Replaying every decision against the case…</p>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Compact vitals strip (below lg) ─────────────────────────────────────────

function CompactVitals({ onOpen }: { onOpen: () => void }) {
  const { patient, now, config } = useClinicalEvents()
  const live = useLiveVitals()
  const alarms = patient.alarms
  const unmeasured = new Set<string>(config.initial_state?.unmeasured ?? [])
  const cell = (label: string, value: string, tone: string) => (
    <span className="flex items-baseline gap-1.5">
      <span className="text-[10px] font-semibold tracking-[0.1em] text-enc-scope-dim uppercase">{label}</span>
      <span className={cn("font-mono text-[19px] leading-none font-medium tabular-nums", tone)}>{value}</span>
    </span>
  )

  return (
    // An alarm gets a line of its own under the numbers: on a phone the one row has no room left for it.
    <button type="button" onClick={onOpen} data-tour="patient" className="flex shrink-0 flex-col gap-1.5 bg-enc-scope px-4 py-2.5 text-left" aria-label="Open the patient and monitor">
      <span className="flex w-full items-center gap-4">
        <Activity className={cn("h-4 w-4 shrink-0", alarms.length > 0 ? "enc-live-dot text-enc-scope-crit" : "text-enc-ecg")} />
        <span className="flex min-w-0 flex-1 items-baseline gap-4">
          {cell("HR", patient.rhythm === "vf" || unmeasured.has("hr") ? "—" : String(live.hr), "text-enc-ecg")}
          {cell("BP", unmeasured.has("bp") ? "—" : live.systolic + "/" + live.diastolic, "text-enc-nibp")}
          {cell("SpO₂", unmeasured.has("spo2") ? "—" : String(live.spo2), "text-enc-spo2")}
        </span>
        <span className="shrink-0 font-mono text-[12px] text-enc-scope-dim tabular-nums">{formatClock(now)}</span>
      </span>
      {alarms.length > 0 && <span className="self-start rounded bg-enc-crit px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-white">{alarmLabel(alarms[0])}</span>}
    </button>
  )
}

// ── Differential dialog ─────────────────────────────────────────────────────

function DifferentialDialogBody({ initial, onSave }: { initial: string[]; onSave: (ranked: string[]) => void }) {
  const [slots, setSlots] = useState<string[]>(() => [0, 1, 2].map((i) => initial[i] ?? ""))
  const canSave = slots.some((s) => s.trim())
  return (
    <DialogContent className="max-w-[96vw] sm:max-w-lg">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <ClipboardList className="h-5 w-5 text-slate-500" /> Your differential
        </DialogTitle>
        <DialogDescription>Commit to a working ranking now. It is part of the record, and you can revise it as the case evolves.</DialogDescription>
      </DialogHeader>
      <DifferentialSlots values={slots} onChange={(i, v) => setSlots((prev) => prev.map((s, j) => (j === i ? v : s)))} />
      <DialogFooter>
        <Button onClick={() => onSave(slots.map((s) => s.trim()))} disabled={!canSave} className="bg-brand-600 hover:bg-brand-700">
          Save differential
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
