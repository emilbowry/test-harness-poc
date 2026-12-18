import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { scopedClearSaved } from "../../../../support/contracts/localdataRegressions.mts"
import { scopedClearSavedCases } from "../../../../support/fixtures/localdataRegressions.mts"

export default defineTest(scopedClearSaved, scopedClearSavedCases, (_scenario, outcome) => {
  assert.equal(outcome.initialTokenPresent, true)
  assert.equal(outcome.crossWorkflowClearBlocked, true)
  assert.equal(outcome.wrongHistoryViewBlocked, true)
  assert.equal(outcome.staleAfterAddBlocked, true)
  assert.equal(outcome.freshClearRemovedDrafts, true)
  assert.equal(outcome.activeWorkflowPreservedAfterClear, true)
  assert.equal(outcome.closedCopyPreservedAfterStaleClear, true)
  assert.equal(outcome.closedCopyPreservedAfterUntokenedClearSaved, true)
})
