import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";

import { collectTextChecks, judgePrompt, parseTextJudgments } from "../rubricJudge";
import { DIAGNOSIS_JUDGMENT, scoreEncounter, textCheckKey } from "../DualScorer";
import type { ClinicalEvent } from "../../../lib/simulation/encounter-events";
import type { SimulationCaseConfig } from "../../../lib/simulation/case-schema";

// The built-in trial case (committed in full): a rubric with ECG, reasoning, plan and diagnosis checks.
const config = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "data", "cases", "simulation", "acute-anterior-stemi.json"), "utf8")
) as SimulationCaseConfig;

// A student who is right but uses none of the case's phrases.
const events: ClinicalEvent[] = [
    { type: "TEST_ORDERED", timestamp: 30, testId: "ecg_12_lead", testName: "12-lead ECG" },
    { type: "RESULT_INTERPRETED", timestamp: 90, testId: "ecg_12_lead", orderTimestamp: 30, studentInterpretation: "Big ST rise across the chest leads, heart attack of the front wall" } as ClinicalEvent,
    { type: "DIAGNOSIS_SUBMITTED", timestamp: 300, primary: "Front wall heart attack", reasoning: "Chest pain with ST rise in the chest leads" },
];

const ecgItem = config.scoring_rubric!.items.find((i) => i.id === "cr_recognise_ecg")!;

describe("rubric free-text checks", () => {
    it("collects each check once, with what the student wrote, plus the diagnosis", () => {
        const checks = collectTextChecks(config, events);
        const keys = checks.map((c) => c.key);
        assert.equal(new Set(keys).size, keys.length);
        assert.ok(keys.includes(DIAGNOSIS_JUDGMENT));
        const ecg = checks.find((c) => c.key === textCheckKey(ecgItem.met_when!));
        assert.ok(ecg, "the ECG recognition check is collected");
        assert.match(ecg!.studentText, /chest leads/);
        assert.equal(ecg!.lookingFor, ecgItem.label);
    });

    it("leaves out checks with nothing written for them", () => {
        const keys = collectTextChecks(config, []).map((c) => c.key);
        assert.ok(!keys.some((k) => k.startsWith("plan_mentions:")), "no plan was submitted");
    });

    it("shows the examiner plans written in reasoning even with an empty plan box", () => {
        const log: ClinicalEvent[] = [
            { type: "DIAGNOSIS_SUBMITTED", timestamp: 1, primary: "Test", reasoning: "I would give aspirin" },
            { type: "MANAGEMENT_SUBMITTED", timestamp: 2, steps: [] },
        ];
        const checks = collectTextChecks(config, log).filter(c => c.key.startsWith("plan_mentions:"));
        assert.ok(checks.length > 0);
        assert.ok(checks.every(c => c.studentText.includes("I would give aspirin")));
    });

    it("the prompt names every check key", () => {
        const checks = collectTextChecks(config, events);
        const prompt = judgePrompt(config, checks);
        const encodedChecks = prompt.split("Checks:\n")[1]?.split("\n\nReturn STRICTLY")[0];
        assert.ok(encodedChecks, "the prompt contains its checks as structured data");
        const promptedKeys = (JSON.parse(encodedChecks!) as Array<{ key: string }>).map((c) => c.key);
        assert.deepEqual(promptedKeys, checks.map((c) => c.key));
    });

    it("does not accept a partial examiner reply as final", () => {
        const checks = collectTextChecks(config, events);
        const firstOnly = JSON.stringify({ verdicts: { [checks[0].key]: true } });
        assert.equal(parseTextJudgments(checks, firstOnly), null);
    });

    it("accepts only a boolean verdict for every check", () => {
        const checks = collectTextChecks(config, events);
        const complete = Object.fromEntries(checks.map((c) => [c.key, true]));
        assert.deepEqual(parseTextJudgments(checks, JSON.stringify({ verdicts: complete })), complete);
        const malformed = { ...complete, [checks[0].key]: "true" };
        assert.equal(parseTextJudgments(checks, JSON.stringify({ verdicts: malformed })), null);
    });

    it("the AI's verdicts decide; without them the phrases do", () => {
        const byPhrase = scoreEncounter(events, config);
        assert.equal(byPhrase.diagnosis.isCorrect, false);
        assert.equal(byPhrase.items.find((i) => i.id === "cr_recognise_ecg")!.credit < 1, true);

        const judgments = Object.fromEntries(collectTextChecks(config, events).map((c) => [c.key, true]));
        const byAi = scoreEncounter(events, config, judgments);
        assert.equal(byAi.diagnosis.isCorrect, true);
        assert.equal(byAi.items.find((i) => i.id === "cr_recognise_ecg")!.credit, 1);
        assert.ok(byAi.clinicalScore > byPhrase.clinicalScore);
    });

    it("a verdict of false is respected even when a phrase would match", () => {
        const withPhrase: ClinicalEvent[] = [...events.slice(0, 2), { type: "DIAGNOSIS_SUBMITTED", timestamp: 300, primary: "STEMI", reasoning: "" }];
        const judgments = { [DIAGNOSIS_JUDGMENT]: false };
        assert.equal(scoreEncounter(withPhrase, config, judgments).diagnosis.isCorrect, false);
        assert.equal(scoreEncounter(withPhrase, config).diagnosis.isCorrect, true);
    });
});
