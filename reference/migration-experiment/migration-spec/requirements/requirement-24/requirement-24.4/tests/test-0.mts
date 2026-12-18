import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { offlineWorkHistoryTransitions } from "../../../../support/contracts/swiftRegressions.mts"
import { historyOfflineCases } from "../../../../support/fixtures/swiftRegressions.mts"

export default defineTest(offlineWorkHistoryTransitions, historyOfflineCases, ({ input }, actual) => {
  const { offlineWorkflow, onlineWorkflow, completedLocalWorkflow, completedOnlineWorkflow } = input
  assert.deepEqual(actual.onlineVisibleOfflineIDs, [offlineWorkflow])
  assert.deepEqual(actual.onlineVisibleOnlineIDs, [onlineWorkflow])
  assert.deepEqual(actual.onlineVisibleCompletedIDs.toSorted(), [completedLocalWorkflow, completedOnlineWorkflow].toSorted())
  assert.deepEqual(actual.afterDisconnectOfflineIDs, [offlineWorkflow])
  assert.deepEqual(actual.afterDisconnectOnlineIDs, [])
  assert.deepEqual(actual.afterDisconnectCompletedIDs, [completedLocalWorkflow])
  assert.deepEqual(actual.afterStaleReadOnlineIDs, [])
  assert.deepEqual(actual.afterStaleReadCompletedIDs, [completedLocalWorkflow])
  assert.equal(actual.currentOpenWorkflow, offlineWorkflow)
  assert.equal(actual.staleOpenChangedSelection, false)
  assert.equal(actual.surfaceWorkflowAfterStaleOpen, offlineWorkflow)
})
