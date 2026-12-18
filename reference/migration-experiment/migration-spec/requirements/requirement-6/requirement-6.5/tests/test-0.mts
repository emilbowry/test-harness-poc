import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { handoffConsent } from "../../../../support/contracts/navigation.mts"
import { decisions } from "../../../../support/fixtures/navigation.mts"

export default defineTest(handoffConsent, decisions, ({ input }, result) => {
  const requested = { project: input.alert.project, stage: input.alert.stage }
  assert.deepEqual(result.before.active, input.initial)
  assert.equal(result.before.workflow, undefined)
  assert.deepEqual(result.offered, requested)
  if (input.accept) {
    assert.deepEqual(result.after.active, requested)
    assert.equal(result.after.workflow, input.alert.workflow)
  } else {
    assert.deepEqual(result.after.active, input.initial)
    assert.equal(result.after.workflow, undefined)
  }
})
