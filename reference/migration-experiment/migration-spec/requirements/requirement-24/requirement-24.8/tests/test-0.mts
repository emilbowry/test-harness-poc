import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { retiredWorkspace } from "../../../../support/contracts/swiftRegressions.mts"
import { replacementCases } from "../../../../support/fixtures/swiftRegressions.mts"

export default defineTest(retiredWorkspace, replacementCases, ({ input }, actual) => {
  assert.ok(actual.retiredOperationExecuted)
  assert.equal(actual.visibleProject, input.projectB)
  assert.ok(actual.lateCallbackIgnored)
  assert.ok(actual.retiredInterestIgnored)
})
