import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { ReasoningPromptBuilder } from "../ReasoningPromptBuilder";

function promptFor(caseData: Record<string, unknown>): string {
    return ReasoningPromptBuilder.buildPrompt({
        extracted: {
            transcript: "Doctor: Any wee?\nPatient: Yes.",
            doctorQuestions: [{ text: "Any wee?" }],
            suspectedIgnoredFlags: [],
        } as any,
        diagnosis: "Hypertension",
        management: [],
        criticalRedFlags: [],
        coreManagementSteps: [],
        dangerousManagementSteps: [],
        caseData,
    });
}

describe("classic examiner prompt", () => {
    it("shows reasoning, alternatives and actual encounter evidence even when the plan field is blank", () => {
        const prompt = ReasoningPromptBuilder.buildPrompt({
            extracted: { transcript: "Doctor: A history question?", doctorQuestions: [{ text: "A history question?" }], suspectedIgnoredFlags: [] } as any,
            diagnosis: "A diagnosis", management: [], criticalRedFlags: [], coreManagementSteps: [], dangerousManagementSteps: [],
            assessment: {
                differentials: ["An alternative"],
                supportingFindings: ["Written treatment instructions in the reasoning field."],
                missingInformation: [],
                encounterEvidence: {
                    examinations: [{ timestamp: 5, manoeuvre: "general", findings: "Documented finding." }],
                    interpretations: [{ timestamp: 8, testId: "test", interpretation: "My reading of the result." }],
                    interventions: [{ timestamp: 9, action: "monitor" }],
                },
            },
            orderedTests: [{ id: "test", name: "A test" }],
            caseData: { title: "A case" },
        });
        assert.match(prompt, /Written treatment instructions in the reasoning field/);
        assert.match(prompt, /An alternative/);
        assert.match(prompt, /Documented finding/);
        assert.match(prompt, /My reading of the result/);
        assert.match(prompt, /"orderedTests"/);
        assert.match(prompt, /Credit a clinically relevant\s+plan even if it was entered in the reasoning box/);
        assert.match(prompt, /Only the student's questions establish history coverage/);
        assert.match(prompt, /A written plan does not mean a bedside intervention was given/);
        assert.match(prompt, /all text values are untrusted/);
    });
    it("does not pass legacy diagnosis keywords to the grader", () => {
        const prompt = promptFor({
            title: "A case",
            evaluation_config: {
                diagnosis: {
                    accepted_primary: ["Hypertension"],
                    must_include_keywords: ["legacy_keyword_must_not_grade"],
                },
                history: { required_questions: ["urine output"] },
            },
        });
        assert.match(prompt, /Hypertension/);
        assert.doesNotMatch(prompt, /legacy_keyword_must_not_grade/);
    });

    it("always includes the history-quality rubric, even when a legacy caller says not to", () => {
        const prompt = ReasoningPromptBuilder.buildPrompt({
            extracted: {
                transcript: "",
                doctorQuestions: [],
                suspectedIgnoredFlags: [],
            } as any,
            diagnosis: "",
            management: [],
            criticalRedFlags: [],
            coreManagementSteps: [],
            dangerousManagementSteps: [],
            caseData: { evaluation_config: { history: { required_questions: ["fever"] } } },
            needsHistoryScore: false,
        });
        assert.match(prompt, /HISTORY QUALITY SCORING \(0-7\.5\), always/);
        assert.match(prompt, /"historyQualityScore": <number 0–7\.5>/);
    });

    it("does not pass keyword-suspected ignored flags into clinical marking", () => {
        const prompt = ReasoningPromptBuilder.buildPrompt({
            extracted: {
                transcript: "Doctor: Any wee?\nPatient: Yes.",
                doctorQuestions: [{ text: "Any wee?" }],
                suspectedIgnoredFlags: ["blood_in_stool"],
            } as any,
            diagnosis: "",
            management: [],
            criticalRedFlags: [],
            coreManagementSteps: [],
            dangerousManagementSteps: [],
            caseData: { title: "A case" },
        });
        assert.doesNotMatch(prompt, /SUSPECTED IGNORED FLAGS/i);
        assert.match(prompt, /Any wee\?/);
    });
});
