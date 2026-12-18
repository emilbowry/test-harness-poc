import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { publicationTargetInvalidation } from "../../../../support/contracts/localdataRegressions.mts"
import { publicationInvalidationCases } from "../../../../support/fixtures/localdataRegressions.mts"

export default defineTest(publicationTargetInvalidation, publicationInvalidationCases, (scenario, outcome) => {
  assert.equal(outcome.hadJoinTarget, true)
  assert.equal(outcome.joinAccepted, scenario.expectedAccepted)
  assert.equal(outcome.workflowOpened, scenario.expectedAccepted)
})
