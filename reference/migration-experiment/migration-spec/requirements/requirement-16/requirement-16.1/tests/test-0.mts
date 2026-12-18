import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { planning } from "../../../../support/contracts/tooling.mts"
import { refusals } from "../../../../support/fixtures/tooling.mts"

export default defineTest(planning, refusals, (_, plan) => {
  assert.equal(plan.ran, false)
  assert.equal(plan.accepted, false)
})
