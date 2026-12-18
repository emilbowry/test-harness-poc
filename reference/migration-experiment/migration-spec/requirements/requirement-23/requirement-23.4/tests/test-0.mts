import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { rollbackCacheInvalidation } from "../../../../support/contracts/localdataRegressions.mts"
import { rollbackCacheCases } from "../../../../support/fixtures/localdataRegressions.mts"

export default defineTest(rollbackCacheInvalidation, rollbackCacheCases, ({ input }, outcome) => {
  assert.equal(outcome.duringTransactionObserveChanged, true)
  assert.deepEqual(
    outcome.duringTransactionWorkItems,
    [input.committedItem, input.uncommittedLocalItem, input.uncommittedObservedItem].sort(),
  )
  assert.deepEqual(
    outcome.duringTransactionWizardOptions,
    [input.committedAsset, input.uncommittedAsset].sort(),
  )
  assert.deepEqual(outcome.afterRollbackWorkItems, [input.committedItem])
  assert.deepEqual(outcome.afterRollbackWizardOptions, [input.committedAsset])
  assert.equal(outcome.replayObserveChanged, true)
  assert.deepEqual(
    outcome.afterReplayWorkItems,
    [input.committedItem, input.uncommittedObservedItem].sort(),
  )
})
