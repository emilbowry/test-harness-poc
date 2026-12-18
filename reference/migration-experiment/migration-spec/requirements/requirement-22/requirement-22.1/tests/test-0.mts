import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { capabilityReview } from "../../../../support/contracts/localdataRegressions.mts"
import { capabilityReviewCases } from "../../../../support/fixtures/localdataRegressions.mts"

export default defineTest(capabilityReview, capabilityReviewCases, (scenario, outcome) => {
  assert.deepEqual(new Set(outcome.filteredItemIds), new Set(scenario.expectedFilteredIds))
  assert.equal(outcome.initialRequiresIndividual, scenario.expectedIndividual)
  assert.equal(outcome.initialReady, scenario.expectedInitialReady)
  assert.equal(outcome.afterFirstReady, scenario.expectedAfterFirstReady)
  assert.equal(outcome.afterFirstSignOff, scenario.expectedAfterFirstSignOff)
  assert.equal(outcome.afterAllReady, scenario.expectedAfterAllReady)
  assert.equal(outcome.withPrivateDraftReady, scenario.expectedWithPrivateDraftReady)
  assert.equal(outcome.withPrivateDraftSignOff, scenario.expectedWithPrivateDraftSignOff)
  assert.equal(outcome.afterClearingDraftReady, scenario.expectedAfterClearingDraftReady)
  assert.equal(outcome.finalSignOff, scenario.expectedFinalSignOff)
})
