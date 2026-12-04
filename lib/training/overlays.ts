// What turns an MBBS live case into a nursing one. The patient, the clock and how they respond to treatment stay
// exactly as the MBBS case has them (lib/simulation/live-plan.ts); a nurse sees the tray in nursing words, learns
// which treatments wait for a doctor's order, and ends the case with a handover to the doctor instead of a diagnosis.
//
// Every scope decision and every handover point comes from a source named beside it, all filed in guidelines/:
//   SBA 2010: MoHFW "Guidelines for Antenatal Care and Skilled Attendance at Birth by ANMs/LHVs/SNs", April 2010
//             (printed pages). Written for staff nurses, so it says what a nurse does before the doctor arrives.
//   RCUK 2021: Resuscitation Council UK, Emergency treatment of anaphylaxis, May 2021, and its algorithm.
//   ICMR PPH 2025: ICMR Standard Treatment Workflow, Postpartum Haemorrhage, 2025.
//
// Pure data and pure functions: no I/O. Imported only by the server (data/cases, scoring); the handover points are
// answers, and the play view withholds `training_rubric` (lib/cases/views.ts).

import { trainingCase, playedAsNurse, type TrainingCase } from "./catalog"

/** Who may give a treatment. "order": only once a doctor has been told and has ordered it. */
export type NurseScope = "own" | "protocol" | "order"

export interface TreatmentOverride {
  scope: NurseScope
  label?: string
  detail?: string
  /** Make an item count at the bedside (it is "supportive" in the MBBS case), with its time limit. */
  essentialWithin?: number
}

export interface HandoverPoint {
  id: string
  /** What the examiner looks for, in plain words. */
  lookingFor: string
  part: "situation" | "background" | "assessment" | "request" | "monitoring"
}

export interface NursingOverlay {
  nursingId: string
  /** Shown above the tabs for the whole encounter. */
  brief: string
  /** Treatments that count as telling the doctor; an "order" treatment given before any of them is outside the role. */
  doctorCalledBy: string[]
  treatments: Record<string, TreatmentOverride>
  handover: HandoverPoint[]
  /** A handover that would earn every point, shown in the debrief. Facts only from the case itself. */
  modelHandover: { s: string; b: string; a: string; r: string }
  keyPoints: Array<{ text: string; source: string }>
}

const PPH: NursingOverlay = {
  nursingId: "nursing-bleeding-after-birth",
  brief:
    "You are the staff nurse in the labour room. The doctor is in the building but not in the room. Act on what is in your role, call the doctor, and give anything that needs an order only once it is ordered. End with your handover.",
  doctorCalledBy: ["call_for_help"],
  treatments: {
    call_for_help: { scope: "own", label: "Shout for help and call the doctor", essentialWithin: 5 },
    uterine_massage: { scope: "own" },
    iv_access: { scope: "own" },
    rapid_crystalloid_bolus: { scope: "protocol" },
    oxytocin_infusion: { scope: "protocol" },
    catheterise_bladder: { scope: "own" },
    oxygen_mask: { scope: "own" },
    bimanual_compression: { scope: "own" },
    tranexamic_acid_1g: { scope: "order", label: "Tranexamic acid 1 g IV, as ordered" },
    misoprostol_800mcg: { scope: "order", label: "Misoprostol 800 mcg, as ordered" },
    oxytocin_iv_bolus: { scope: "order" },
    dextrose_infusion: { scope: "own" },
  },
  handover: [
    { id: "situation", part: "situation", lookingFor: "Says who she is and the problem now: heavy bleeding after birth (postpartum haemorrhage), with signs of shock." },
    { id: "background", part: "background", lookingFor: "Gives the background: a vaginal birth about an hour ago." },
    { id: "numbers", part: "assessment", lookingFor: "Gives her observations with numbers: at least the pulse and the blood pressure." },
    { id: "uterus", part: "assessment", lookingFor: "Says the uterus is soft, boggy or not well contracted (or describes what massage found)." },
    { id: "done", part: "assessment", lookingFor: "Says what has already been done, such as uterine massage, IV lines, fast fluids and the oxytocin drip." },
    { id: "request", part: "request", lookingFor: "Asks clearly for something: the doctor to come now, blood to be arranged, or an order such as tranexamic acid." },
    { id: "monitoring", part: "monitoring", lookingFor: "Plans to keep checking pulse, BP and blood loss about every 15 minutes, and to watch urine output." },
  ],
  modelHandover: {
    s: "This is Sunita Devi, 26, in the labour room. She is bleeding heavily with clots an hour after birth and she is in shock.",
    b: "She had a normal birth about an hour ago, after labour on a drip.",
    a: "Pulse 118, BP 88/56 and falling, breathing 24. Her uterus is soft. I have massaged it, put in two IV lines, started 1 litre of Ringer lactate fast and oxytocin 20 IU in 500 mL, and catheterised her.",
    r: "Please come now. She needs blood arranged, and do you want tranexamic acid given? I am checking her pulse, BP and blood loss every 15 minutes.",
  },
  keyPoints: [
    { text: "The first steps belong to you: shout for help, check the vital signs, put in an IV line, start Ringer lactate or saline fast, massage the uterus, give oxygen.", source: "MoHFW SBA guidelines 2010, p. 76" },
    { text: "Oxytocin 20 IU in 500 mL Ringer lactate or saline at 40 to 60 drops a minute, and uterine massage, while the uterus stays soft.", source: "MoHFW SBA guidelines 2010, pp. 76-77" },
    { text: "Do not resuscitate with dextrose unless nothing else is available.", source: "MoHFW SBA guidelines 2010, p. 77" },
    { text: "Watch the vital signs and blood loss every 15 minutes, and fluid in and urine out.", source: "MoHFW SBA guidelines 2010, p. 76" },
    { text: "Tranexamic acid 1 g slow IV is given as early as possible and within 3 hours of birth. It is not in the SBA list, so it waits for the doctor's order.", source: "ICMR STW Postpartum Haemorrhage 2025" },
  ],
}

const ECLAMPSIA: NursingOverlay = {
  nursingId: "nursing-fit-at-36-weeks",
  brief:
    "You are the staff nurse in the labour room. The doctor is in the building but not in the room. Act on what is in your role, call the doctor, and give anything that needs an order only once it is ordered. End with your handover.",
  doctorCalledBy: ["call_obstetric_team"],
  treatments: {
    call_obstetric_team: { scope: "own", label: "Call the doctor: obstetric emergency", essentialWithin: 5 },
    airway_position_oxygen: { scope: "own" },
    iv_access: { scope: "own" },
    mgso4_loading_dose: {
      scope: "protocol",
      label: "Magnesium sulphate, first dose",
      detail: "Your part: 10 g of 50% deep IM, 5 g in each buttock (SBA 2010). The 4 g IV part waits for the doctor's order.",
    },
    labetalol_iv: { scope: "order", label: "Lower the BP, as ordered: IV labetalol or oral nifedipine" },
    foley_catheterisation: { scope: "own" },
    close_monitoring: { scope: "own" },
    mgso4_rescue_dose: { scope: "order", label: "Magnesium sulphate rescue dose, as ordered" },
    diazepam_iv: { scope: "order" },
    sublingual_nifedipine: { scope: "order" },
    fluid_bolus_500ml: { scope: "order" },
  },
  handover: [
    { id: "situation", part: "situation", lookingFor: "Says who she is and the problem now: a fit at 36 weeks of pregnancy (eclampsia), now drowsy with a severe headache or blurred vision." },
    { id: "background", part: "background", lookingFor: "Gives the background: 36 weeks pregnant, the fit happened at home." },
    { id: "numbers", part: "assessment", lookingFor: "Gives her observations with numbers: at least the blood pressure, and the oxygen saturation or pulse." },
    { id: "done", part: "assessment", lookingFor: "Says what has already been done: on her left side, airway cleared, oxygen, IV line, and the first dose of magnesium sulphate." },
    { id: "request", part: "request", lookingFor: "Asks clearly for the doctor to come now, or for an order to bring the BP down." },
    { id: "monitoring", part: "monitoring", lookingFor: "Plans not to leave her alone and to keep recording BP, breathing, and the effect of magnesium (such as reflexes or urine output)." },
  ],
  modelHandover: {
    s: "This is Sana Khan, 23, 36 weeks pregnant, in the labour room. She had a fit at home and is drowsy with a very bad headache and blurred vision.",
    b: "She is 36 weeks pregnant. Her sister saw the fit at home.",
    a: "BP 172/116, pulse 108, saturation 93%. I have turned her onto her left side, cleared her airway, started oxygen, put in an IV line, and given the first dose of magnesium sulphate, 5 g deep IM in each buttock.",
    r: "Please come now. Her BP needs to come down: what would you like me to give? I am staying with her and recording her BP and breathing.",
  },
  keyPoints: [
    { text: "During and after a fit: keep the airway clear, turn her onto her left side, gently suction the mouth, and protect her from injury. Do not force anything into her mouth during a fit.", source: "MoHFW SBA guidelines 2010, p. 79" },
    { text: "A staff nurse gives the first dose of magnesium sulphate: 10 g of 50% deep IM, 5 g in each buttock.", source: "MoHFW SBA guidelines 2010, p. 80" },
    { text: "Never leave her alone, protect her from falls, and keep a record of her vital signs.", source: "MoHFW SBA guidelines 2010, p. 80" },
    { text: "Medicines to lower the BP (IV labetalol, or nifedipine by mouth) are given on the doctor's order. Nifedipine is never given under the tongue.", source: "FOGSI GCPR Hypertensive Disorders in Pregnancy 2026" },
  ],
}

const ANAPHYLAXIS: NursingOverlay = {
  nursingId: "nursing-breathless-after-injection",
  brief:
    "You are the triage nurse in emergency. The emergency doctor is with another patient. Act on what is in your role, call for help, and give anything that needs an order only once it is ordered. End with your handover.",
  doctorCalledBy: ["call_for_help_airway", "escalate_critical_care"],
  treatments: {
    call_for_help_airway: { scope: "own", label: "Call for help: doctor and resuscitation team" },
    im_adrenaline_0_5mg: {
      scope: "protocol",
      detail: "0.5 mL of 1 mg/mL (1:1000) IM, outer thigh. Anyone trained may give it without a prescription. Repeat at 5 min if no better.",
    },
    lie_flat_legs_raised: { scope: "own" },
    high_flow_oxygen: { scope: "own" },
    iv_access: { scope: "own" },
    crystalloid_bolus_500_1000ml: { scope: "order", label: "IV fluid bolus 500 to 1000 mL, as ordered" },
    escalate_critical_care: { scope: "own", label: "Call critical care: he is not responding" },
    adrenaline_infusion_low_dose: { scope: "order", label: "Adrenaline infusion, run by the specialist" },
    bag_mask_then_intubation: { scope: "own", label: "Bag-mask with oxygen; airway trolley for the doctor" },
    salbutamol_nebulised: { scope: "order", label: "Salbutamol nebuliser, as ordered" },
    chlorphenamine_iv: { scope: "order", label: "Chlorphenamine IV, as ordered" },
    hydrocortisone_iv: { scope: "order", label: "Hydrocortisone IV, as ordered" },
    adrenaline_1mg: { scope: "order" },
    sit_upright: { scope: "own" },
  },
  handover: [
    { id: "situation", part: "situation", lookingFor: "Says who he is and the problem now: anaphylaxis (a severe allergic reaction) after an injection, with a swelling airway, wheeze or low BP." },
    { id: "background", part: "background", lookingFor: "Gives the background: an IV injection at a clinic for fever a short while ago, and no known allergy." },
    { id: "numbers", part: "assessment", lookingFor: "Gives his observations with numbers: at least the BP and the oxygen saturation." },
    { id: "adrenaline", part: "assessment", lookingFor: "Says IM adrenaline was given, with the dose (0.5 mg) or the time." },
    { id: "request", part: "request", lookingFor: "Asks clearly for the doctor to come now, or for airway help (anaesthetist), or for an order such as IV fluids." },
    { id: "monitoring", part: "monitoring", lookingFor: "Plans to keep watching his airway, breathing, BP and saturation, and to give another adrenaline dose after 5 minutes if he is no better." },
  ],
  modelHandover: {
    s: "This is Rakesh Patil, 36, in emergency. I think he has anaphylaxis: hoarse voice, swollen lips, wheeze and a low BP.",
    b: "He had an injection in a vein at a clinic for fever this evening. He has no known allergy.",
    a: "BP 82/48, pulse 128, breathing 28, saturation 91% on air. I have laid him flat, given IM adrenaline 0.5 mg into his thigh, started high-flow oxygen and put in an IV line.",
    r: "Please come now, and call the anaesthetist: his airway is swelling. Shall I start an IV fluid bolus? If he is no better at 5 minutes I will give a second dose of adrenaline.",
  },
  keyPoints: [
    { text: "Call for help, lie him flat, and give IM adrenaline: 0.5 mL of 1 mg/mL into the outer thigh for an adult. Repeat after 5 minutes if he is no better.", source: "RCUK anaphylaxis algorithm 2021" },
    { text: "Anyone trained may give IM adrenaline from the emergency stock without a prescription first.", source: "RCUK Emergency treatment of anaphylaxis 2021, Appendix 1, p. 55" },
    { text: "Remove the trigger if you can: stop any infusion that is running.", source: "RCUK anaphylaxis algorithm 2021" },
    { text: "IV adrenaline is given only by experienced specialists. Your part is to call them early.", source: "RCUK anaphylaxis algorithm 2021" },
    { text: "If he does not improve after two IM doses, make sure the resuscitation team has been called.", source: "RCUK anaphylaxis algorithm 2021" },
  ],
}

const OVERLAYS: readonly NursingOverlay[] = [PPH, ECLAMPSIA, ANAPHYLAXIS]

/** The nursing overlay a case id is played with (a nursing case, or its assessment copy), if any. */
export function nursingOverlayFor(id: string): NursingOverlay | undefined {
  if (!playedAsNurse(id)) return undefined
  const nursingId = id.replace(/^assess-nurse-/, "nursing-")
  return OVERLAYS.find((o) => o.nursingId === nursingId)
}

type Json = Record<string, any>

/** The patient answers a nurse, not a doctor: the examples the AI copies its voice from say "sister". */
function toNurse(text: unknown): unknown {
  return typeof text === "string" ? text.replace(/\bdoctor\b/g, "sister").replace(/\bDoctor\b/g, "Sister") : text
}

/**
 * A bedside alert is spoken to whoever stands at the bed. In the MBBS case that is the doctor ("Doctor, she is
 * convulsing again!"); here it is the nurse, who is the one waiting for the doctor, so a greeting to the doctor goes
 * and the rest of the line stays word for word.
 */
export function alertForNurse(text: unknown): unknown {
  if (typeof text !== "string") return text
  const out = text
    .replace(/^\s*(?:doctor|doc|sir|madam)\s*[,!:.–—-]+\s*/i, "")
    .replace(/,\s*(?:doctor|doc|sir|madam)(?=\s*[!.?])/gi, "")
  return out === text ? text : out.charAt(0).toUpperCase() + out.slice(1)
}

/**
 * The raw MBBS case (as stored, before the live plan is compiled) turned into the training case `t`. A nurse case
 * gets the nursing overlay; a junior doctor's assessment case is the MBBS case as it is. Either way it carries the
 * training id, its track, and (for the assessment) a flag that keeps the debrief back until the report.
 */
export function asTrainingCase(raw: Json, t: TrainingCase): Json {
  const out: Json = {
    ...raw,
    id: t.id,
    displayTitle: t.title,
    displayDescription: t.blurb,
    track: playedAsNurse(t.id) ? "nursing" : "doctor",
    ...(t.id.startsWith("assess-") ? { assessment: true } : {}),
  }
  const overlay = nursingOverlayFor(t.id)
  if (!overlay || !raw.live_plan) return out

  const plan: Json = raw.live_plan
  const treatments = (plan.treatments as Json[]).map((tr) => {
    const o = overlay.treatments[tr.id]
    if (!o) return tr
    // Labels stay within 80 characters and details within 140, or the plan's normaliser cuts them. Treatments that
    // need an order say "as ordered" in their label, so the tray itself shows what waits for the doctor.
    return {
      ...tr,
      ...(o.label ? { label: o.label } : {}),
      ...(o.detail ? { detail: o.detail } : {}),
      ...(o.essentialWithin !== undefined ? { role: "essential", within_minutes: o.essentialWithin } : {}),
    }
  })
  return {
    ...out,
    objective: overlay.brief,
    ai_listener: "nurse",
    ai_examples: Array.isArray(raw.ai_examples) ? raw.ai_examples.map((ex: Json) => ({ ...ex, patient: toNurse(ex.patient) })) : raw.ai_examples,
    live_plan: {
      ...plan,
      treatments,
      ...(Array.isArray(plan.stages) ? { stages: plan.stages.map((s: Json) => ({ ...s, nurse_says: alertForNurse(s.nurse_says) })) } : {}),
      ...(plan.recovery ? { recovery: { ...plan.recovery, nurse_says: alertForNurse(plan.recovery.nurse_says) } } : {}),
    },
    // The bedside's "Call the doctor" button gives this treatment (components/training/call-doctor.tsx). Not an
    // answer: the brief already tells the nurse to call; when they do is what is marked.
    nurse_call: overlay.doctorCalledBy[0],
    training_rubric: {
      doctorCalledBy: overlay.doctorCalledBy,
      scopes: Object.fromEntries(Object.entries(overlay.treatments).map(([id, o]) => [id, o.scope])),
      handover: overlay.handover,
    },
    training_debrief: { modelHandover: overlay.modelHandover, keyPoints: overlay.keyPoints },
  }
}

export function trainingCaseFor(id: string): TrainingCase | undefined {
  return trainingCase(id)
}
