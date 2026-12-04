// The skills report of the assessment (/training/assess). A candidate shares one link; anyone with it can read the
// report, no sign-in, and nobody can change the account or role in it, because the link carries a signature of both.
// Keyed on the server's Supabase secret, as the unsubscribe links are (lib/email/unsubscribe.ts): no new secret.
//
// Pure: the page reads the attempts and the name, this builds the report from them.

import { createHmac, timingSafeEqual } from "node:crypto"
import { ASSESS_SETS, type AssessRole, type TrainingCase } from "./catalog"

const PURPOSE = "training-report:"

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(PURPOSE + payload).digest("base64url").slice(0, 24)
}

export function reportToken(userId: string, role: AssessRole, secret: string): string {
  const payload = Buffer.from(`${role}:${userId}`).toString("base64url")
  return `${payload}.${sign(payload, secret)}`
}

export function readReportToken(token: string | undefined, secret: string | undefined): { userId: string; role: AssessRole } | null {
  if (!token || !secret || token.length > 200) return null
  const [payload, signature] = token.split(".")
  if (!payload || !signature) return null
  const want = Buffer.from(sign(payload, secret))
  const got = Buffer.from(signature)
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null
  const [role, ...rest] = Buffer.from(payload, "base64url").toString("utf8").split(":")
  const userId = rest.join(":")
  // the signature is what protects it; this only refuses something that cannot be an account id
  if ((role !== "nurse" && role !== "doctor") || !/^[A-Za-z0-9_-]{1,64}$/.test(userId)) return null
  return { userId, role }
}

export interface AttemptIn {
  caseId: string
  score: number | null
  provisional: boolean
  completedAt: string
  feedback: Record<string, any>
}

export interface ReportPart {
  label: string
  value: string
}

export interface ReportCase {
  case: TrainingCase
  done: boolean
  score: number | null
  completedAt: string | null
  stabilised: boolean | null
  /** The furthest step of the untreated course the patient reached, if any. */
  worstStage: string | null
  parts: ReportPart[]
  /** What went less well, in a few short lines, for the candidate and the employer. */
  notes: string[]
}

export interface SkillsReport {
  role: AssessRole
  title: string
  cases: ReportCase[]
  complete: boolean
  overall: number | null
}

/** The bedside steps that were late or not done, by name. */
function missedSteps(bedside: any): string[] {
  const items: Array<{ label: string; status: string }> = bedside?.items ?? []
  return items.filter((i) => i.status === "missed" || i.status === "late").map((i) => `${i.status === "late" ? "Late" : "Not done"}: ${i.label}`)
}

function nurseCase(c: TrainingCase, a: AttemptIn): ReportCase {
  const n = a.feedback.nursing ?? {}
  const scope: Array<{ label: string }> = n.scope ?? []
  const missedPoints: Array<{ lookingFor: string; met: boolean | null }> = (n.handover?.points ?? []).filter((p: any) => p.met === false)
  return {
    case: c,
    done: true,
    score: a.score,
    completedAt: a.completedAt,
    stabilised: n.bedside?.outcome?.stabilised ?? null,
    worstStage: n.bedside?.outcome?.worst_stage ?? null,
    parts: [
      { label: "Acting in time", value: `${n.bedside?.score ?? 0}/100` },
      { label: "Handover to the doctor", value: `${n.handover?.percent ?? 0}%` },
      { label: "Within the nursing role", value: scope.length === 0 ? "Yes" : `${scope.length} step${scope.length === 1 ? "" : "s"} given before an order` },
    ],
    notes: [
      ...missedSteps(n.bedside),
      ...scope.map((s) => `Given before the doctor ordered it: ${s.label}`),
      ...(missedPoints.length > 0 ? [`Handover left out ${missedPoints.length} of ${(n.handover?.points ?? []).length} points`] : []),
    ],
  }
}

function doctorCase(c: TrainingCase, a: AttemptIn): ReportCase {
  const sim = a.feedback.simulation ?? {}
  const bedside = sim.bedside
  const parts: ReportPart[] = []
  if (bedside) parts.push({ label: "Acting in time", value: `${bedside.score}/100` }, { label: "Consultation and reasoning", value: `${bedside.consultationScore}/100` })
  // the built-in chest pain case is marked by its own rubric (engine/evaluation/DualScorer.ts), in domains
  if (!bedside && sim.domains) {
    parts.push({ label: "Clinical reasoning", value: `${sim.domains.clinical_reasoning}/100` }, { label: "Management", value: `${sim.domains.management}/100` })
  }
  if (typeof a.feedback.isCorrect === "boolean") parts.push({ label: "Working diagnosis", value: a.feedback.isCorrect ? "Correct" : "Not reached" })
  const rubricMissed: string[] = (sim.missed ?? []).filter((m: any) => m?.critical).map((m: any) => `Missed: ${m.text}`)
  return {
    case: c,
    done: true,
    score: a.score,
    completedAt: a.completedAt,
    stabilised: bedside?.outcome?.stabilised ?? null,
    worstStage: bedside?.outcome?.worst_stage ?? null,
    parts,
    notes: bedside ? missedSteps(bedside) : rubricMissed.slice(0, 4),
  }
}

/** The report from a candidate's attempts: the FIRST finished attempt on each case of the role's set counts. */
export function buildReport(role: AssessRole, attempts: readonly AttemptIn[]): SkillsReport {
  const set = ASSESS_SETS[role]
  const cases = set.cases.map((c): ReportCase => {
    const first = attempts
      .filter((a) => a.caseId === c.id && a.score !== null && !a.provisional)
      .sort((x, y) => x.completedAt.localeCompare(y.completedAt))[0]
    if (!first) return { case: c, done: false, score: null, completedAt: null, stabilised: null, worstStage: null, parts: [], notes: [] }
    return role === "nurse" ? nurseCase(c, first) : doctorCase(c, first)
  })
  const complete = cases.every((c) => c.done)
  const overall = complete ? Math.round(cases.reduce((s, c) => s + (c.score ?? 0), 0) / cases.length) : null
  return { role, title: set.title, cases, complete, overall }
}
