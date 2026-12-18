import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { demand } from "../../../../support/contracts/lifecycle.mts"
import { rejections } from "../../../../support/fixtures/lifecycle.mts"

export default defineTest(demand, rejections, ({ input }, trace) => {
  assert.ok(trace[0]?.operations.includes("create"))
  assert.ok(trace[0]?.pending)
  const actions = trace.flatMap(step => step.operations)
  const following = actions.slice(actions.indexOf("create") + 1)
  assert.equal(following[0], "observe")
  assert.equal(following.includes("create"), input.samples[1]?.state === "absent")
  assert.ok(trace.at(-1)?.admitted)
})
