import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { planning } from "../../../support/contracts/tooling.mts"
import { plans } from "../../../support/fixtures/tooling.mts"

export default defineTest(planning, plans, ({ command }, plan) => {
  assert.equal(plan.ran, false)
  const available = plan.available.includes(command)
  assert.equal(plan.accepted, available)
  assert.deepEqual(new Set(plan.commands), new Set(available ? [command] : []))
})
