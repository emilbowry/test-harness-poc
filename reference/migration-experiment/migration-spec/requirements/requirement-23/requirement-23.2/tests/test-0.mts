import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { scopedRemoveLocalCopy } from "../../../../support/contracts/localdataRegressions.mts"
import { scopedRemoveLocalCopyCases } from "../../../../support/fixtures/localdataRegressions.mts"

export default defineTest(scopedRemoveLocalCopy, scopedRemoveLocalCopyCases, (_scenario, outcome) => {
  assert.equal(outcome.historySeparatesViews, true)
  assert.equal(outcome.removingClosedHistoryPreservesDrafts, true)
  assert.equal(outcome.closedHistoryClearedOnReopened, true)
  assert.equal(outcome.staleTerminalTokenRejected, true)
  assert.equal(outcome.freshTerminalTokenRemovedCopy, true)
})
