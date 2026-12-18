import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { cabDispatchRestriction } from "../../../../support/contracts/localdataRegressions.mts"
import { cabDispatchCases } from "../../../../support/fixtures/localdataRegressions.mts"

export default defineTest(cabDispatchRestriction, cabDispatchCases, ({ input }, outcome) => {
  assert.deepEqual(new Set(outcome.cabOptions), new Set([input.siblings[0], input.siblings.at(-1)]))
  assert.deepEqual(new Set(outcome.nonCabOptions), new Set(input.siblings))
  assert.equal(outcome.unchangedJoinAccepted, true)
  assert.equal(outcome.unchangedWorkflowExists, true)
  assert.equal(outcome.reorderedJoinAccepted, false)
  assert.equal(outcome.reorderedWorkflowExists, false)
})
