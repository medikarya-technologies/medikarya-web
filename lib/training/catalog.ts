// The training area (/training): nursing practice and the skills assessment. Both play patients that already exist
// in the MBBS library, under ids of their own, so a nursing attempt or an assessment attempt never counts as, or
// mixes with, an MBBS one. What changes for a nurse (the brief, which treatments need a doctor's order, how the
// handover is marked) lives in lib/training/overlays.ts, on the server only.
//
// This file is safe for the browser: names, blurbs and ids, nothing that answers a case.

export type TrainingTrack = "nursing" | "assess"
export type AssessRole = "nurse" | "doctor"

export interface TrainingCase {
  /** The id this case is played and saved under. */
  id: string
  /** The MBBS case it is built on. */
  baseId: string
  title: string
  blurb: string
  setting: string
  minutes: number
  patient: { age: number; gender: "Male" | "Female" }
}

export const NURSING_CASES: readonly TrainingCase[] = [
  {
    id: "nursing-bleeding-after-birth",
    baseId: "26-year-old-woman-bleeding-heavily-an-hour-after-giving-birth",
    title: "Bleeding an hour after birth",
    blurb: "You are the staff nurse in the labour room. A new mother is soaking her pads and the doctor is not in the room.",
    setting: "Labour room",
    minutes: 20,
    patient: { age: 26, gender: "Female" },
  },
  {
    id: "nursing-fit-at-36-weeks",
    baseId: "23-year-old-woman-found-fitting-at-36-weeks",
    title: "A pregnant woman starts fitting",
    blurb: "You are the staff nurse in the labour room. A woman at 36 weeks has just had a fit on the bed beside you.",
    setting: "Labour room",
    minutes: 20,
    patient: { age: 23, gender: "Female" },
  },
  {
    id: "nursing-breathless-after-injection",
    baseId: "36-year-old-man-with-sudden-breathlessness",
    title: "Breathless after an injection",
    blurb: "You are the triage nurse in emergency. A young man walks in hoarse, itchy and struggling to breathe.",
    setting: "Emergency department",
    minutes: 30,
    patient: { age: 36, gender: "Male" },
  },
]

export interface AssessSet {
  role: AssessRole
  title: string
  forWhom: string
  cases: readonly TrainingCase[]
}

// An assessment case is the same patient under an "assess-" id: the first attempt on it is the one the report uses,
// whatever was practised before.
function assessCopy(c: TrainingCase, role: AssessRole): TrainingCase {
  return { ...c, id: `assess-${role}-${c.id.replace(/^nursing-/, "")}` }
}

export const ASSESS_SETS: Record<AssessRole, AssessSet> = {
  nurse: {
    role: "nurse",
    title: "Staff nurse",
    forWhom: "Nursing graduates and staff nurses",
    cases: [NURSING_CASES[0], NURSING_CASES[2]].map((c) => assessCopy(c, "nurse")),
  },
  doctor: {
    role: "doctor",
    title: "Junior doctor",
    forWhom: "Interns, medical officers and junior residents",
    cases: [
      {
        id: "assess-doctor-chest-pain",
        baseId: "61-year-old-man-with-severe-chest-pain-and-sweating",
        title: "Chest pain and sweating",
        blurb: "A 61-year-old man in emergency with crushing chest pain.",
        setting: "Emergency department",
        minutes: 25,
        patient: { age: 61, gender: "Male" },
      },
      {
        id: "assess-doctor-fever-and-confusion",
        baseId: "45-year-old-woman-with-fever-who-has-become-confused",
        title: "Fever and confusion",
        blurb: "A 45-year-old woman with fever who has become confused.",
        setting: "Emergency department",
        minutes: 25,
        patient: { age: 45, gender: "Female" },
      },
    ],
  },
}

const ALL: readonly TrainingCase[] = [...NURSING_CASES, ...ASSESS_SETS.nurse.cases, ...ASSESS_SETS.doctor.cases]

export function trainingCase(id: string): TrainingCase | undefined {
  return ALL.find((c) => c.id === id)
}

export function isTrainingCaseId(id: string): boolean {
  return trainingCase(id) !== undefined
}

export function trackOf(id: string): TrainingTrack | null {
  if (!isTrainingCaseId(id)) return null
  return id.startsWith("assess-") ? "assess" : "nursing"
}

/** Played as a nurse: every nursing case, and the nurse set of the assessment. */
export function playedAsNurse(id: string): boolean {
  return id.startsWith("nursing-") || id.startsWith("assess-nurse-")
}

export function assessRoleOf(id: string): AssessRole | null {
  if (id.startsWith("assess-nurse-")) return "nurse"
  if (id.startsWith("assess-doctor-")) return "doctor"
  return null
}

/** New nursing practice cases a signed-in person may open in a day (the same case again that day is free). */
export const NURSING_CASES_PER_DAY = 3
