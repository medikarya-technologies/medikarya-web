import { it } from "node:test"
import assert from "node:assert/strict"
import { studentMessage } from "../student"
import { isValidUnsubscribe } from "../unsubscribe"

const sample = {
  student: "user_abc", email: "test@example.org", full_name: "Anu Kumar",
  campaign: "welcome", case_id: null, title: null, description: null,
}

it("welcomes the student and signs an opt-out for their own account", () => {
  const { subject, content } = studentMessage(sample, "key")
  assert.equal(subject, "Welcome to MediKarya")
  assert.match(content, /Hi Anu,/)
  assert.match(content, /dashboard\/cases"/)
  const token = content.match(/user_abc&amp;t=([^"]+)/)?.[1]
  assert.ok(isValidUnsubscribe(sample.student, token, "key"))
})

it("links to the selected case and safely renders both patient emails", () => {
  const row = { ...sample, case_id: "case/1", title: "A & B", description: "<img>", full_name: "<script>" }
  for (const campaign of ["reminder", "weekly-2026-12-27"]) {
    const { subject, content } = studentMessage({ ...row, campaign }, "key")
    assert.ok(subject.startsWith(campaign === "reminder" ? "Your first patient" : "This week's patient"))
    assert.match(content, /dashboard\/cases\/case%2F1/)
    assert.match(content, /A &amp; B/)
    assert.match(content, /&lt;img&gt;/)
    assert.match(content, /Hi there,/)
  }
  assert.throws(() => studentMessage({ ...sample, campaign: "reminder" }, "key"))
})
