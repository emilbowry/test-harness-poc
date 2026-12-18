import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { repairRequests } from "../../../../support/contracts/swiftRegressions.mts"
import { outstandingRequests } from "../../../../support/fixtures/swiftRegressions.mts"

export default defineTest(repairRequests, outstandingRequests, ({ input }, actual) => {
  assert.deepEqual(actual.initialLeaseRequests, [])
  assert.deepEqual(actual.repairLeaseRequests, [input.missingNode])
  assert.deepEqual(actual.supersedingLeaseViewing, [input.viewingWorkflow])
  assert.deepEqual(actual.supersedingLeaseRequests, [input.missingNode])
  assert.deepEqual(actual.afterCompletionViewing, [input.nextWorkflow])
  assert.deepEqual(actual.afterCompletionRequests, [])
})
