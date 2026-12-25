import assert from "node:assert/strict"
import { it } from "node:test"
import { deliverWithRefresh } from "../delivery"

it("refreshes once on a refused token and uses the fresh session", async () => {
  const calls: string[] = []
  const state = await deliverWithRefresh("old", async token => {
    calls.push(token)
    return token === "old" ? new Response(null, { status: 401 }) : Response.json({ data: { messageId: "ok" } })
  }, async () => "new")
  assert.deepEqual(calls, ["old", "new"])
  assert.equal(state, "accepted")
})

it("stops after a second refusal or a failed refresh", async () => {
  let attempts = 0
  const refuse = async () => {
    attempts++
    return new Response(null, { status: 401 })
  }
  assert.equal(await deliverWithRefresh("old", refuse, async () => "new"), "rejected")
  assert.equal(attempts, 2)
  assert.equal(await deliverWithRefresh("old", refuse, async () => { throw Error("offline") }), "rejected")
  assert.equal(attempts, 3)
})

it("does not resend after timeout, ambiguous success, rate limiting or server failure", async () => {
  for (const code of [0, 200, 429, 503]) {
    let attempts = 0
    const state = await deliverWithRefresh("old", async () => {
      attempts++
      if (!code) throw Error("timeout")
      return Response.json({}, { status: code })
    }, async () => "new")
    assert.equal(attempts, 1)
    assert.equal(state, code === 429 ? "rejected" : "uncertain")
  }
})
