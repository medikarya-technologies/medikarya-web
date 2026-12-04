// =========================
// engine/evaluation/handoverJudge.ts
// =========================
// The AI's reading of a nurse's handover to the doctor (a nursing training case, lib/training/overlays.ts). Each
// handover point is a plain statement of what a good handover contains; the AI says which ones the nurse's own words
// meet. One call; null if it fails, and the attempt is then saved as provisional, like the MBBS examiner.

import { GoogleGenerativeAI } from "@google/generative-ai";
import { RUBRIC_EXAMINER_MODEL } from "./gradingVersion";

export interface HandoverPointIn {
    id: string;
    lookingFor: string;
}

export interface WrittenHandover {
    concern: string;
    sbar: string;
    plan: string[];
}

export type HandoverVerdicts = Record<string, boolean>;

export function handoverPrompt(points: readonly HandoverPointIn[], written: WrittenHandover): string {
    return `You are an experienced nurse educator marking a staff nurse's handover to a doctor during an emergency.
Decide, for each point below, whether the nurse's own words meet it. Judge meaning, not exact words: lay words,
abbreviations and spelling slips are fine. A point is met only if the nurse actually says it; do not assume.
Numbers must be given as numbers when the point asks for them.

POINTS:
${points.map((p) => `- ${p.id}: ${p.lookingFor}`).join("\n")}

WHAT THE NURSE WROTE
Main concern: ${written.concern || "(blank)"}
Handover to the doctor:
${written.sbar || "(blank)"}
What they will do and watch next:
${written.plan.length > 0 ? written.plan.map((s) => `- ${s}`).join("\n") : "(blank)"}

Reply with JSON only: {"verdicts": {"<point id>": true or false, ...}} with every point id present.`;
}

export function parseHandoverVerdicts(points: readonly HandoverPointIn[], response: string): HandoverVerdicts | null {
    try {
        const parsed = JSON.parse(response) as { verdicts?: Record<string, unknown> };
        const verdicts = parsed.verdicts;
        if (!verdicts || typeof verdicts !== "object" || Array.isArray(verdicts)) return null;
        const out: HandoverVerdicts = {};
        for (const p of points) {
            if (typeof verdicts[p.id] !== "boolean") return null;
            out[p.id] = verdicts[p.id] as boolean;
        }
        return out;
    } catch {
        return null;
    }
}

/** The AI's verdicts on each point, or null if the call failed. A blank handover meets nothing and needs no call. */
export async function judgeHandover(points: readonly HandoverPointIn[], written: WrittenHandover): Promise<HandoverVerdicts | null> {
    const blank = !written.concern.trim() && !written.sbar.trim() && written.plan.length === 0;
    if (blank) return Object.fromEntries(points.map((p) => [p.id, false]));
    try {
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) throw new Error("Missing GEMINI_API_KEY");
        const model = new GoogleGenerativeAI(apiKey).getGenerativeModel({
            model: RUBRIC_EXAMINER_MODEL,
            generationConfig: { temperature: 0, responseMimeType: "application/json" },
        });
        const res = await model.generateContent(handoverPrompt(points, written));
        return parseHandoverVerdicts(points, res.response.text());
    } catch (err: any) {
        console.error("handoverJudge: AI call failed:", err?.message ?? err);
        return null;
    }
}
