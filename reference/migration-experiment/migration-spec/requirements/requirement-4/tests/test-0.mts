import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { demand } from "../../../support/contracts/lifecycle.mts"
import { cold } from "../../../support/fixtures/lifecycle.mts"

export default defineTest(demand, cold, ({ input }, trace) => {
  assert.ok(trace[0]?.operations.includes("create"))
  assert.equal(trace.length, input.samples.length)
  for (const [i, step] of trace.entries()) {
    const ready = input.samples[i]?.state === "available"
    assert.equal(step.pending, !ready)
    assert.equal(step.admitted, ready)
  }
})
