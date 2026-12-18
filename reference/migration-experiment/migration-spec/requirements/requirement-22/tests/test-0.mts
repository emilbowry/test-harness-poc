import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { visitBoundarySubmission } from "../../../support/contracts/localdataRegressions.mts"
import { visitBoundaryCases } from "../../../support/fixtures/localdataRegressions.mts"

export default defineTest(visitBoundarySubmission, visitBoundaryCases, (scenario, outcome) => {
  if (scenario.input.caseKind === "currentDraft") {
    assert.equal(outcome.savedDraft?.createdBy, scenario.input.subject)
    assert.equal(outcome.savedDraft?.note, scenario.input.note)
  }
  assert.equal(outcome.actionApplied, scenario.expectedApplied)
  assert.equal(outcome.promotedAfterAction, scenario.expectedPromotedAfterAction)
  assert.equal(outcome.signOffStatus, scenario.expectedSignOff)
  assert.equal(outcome.promotedAfterSignOff, scenario.expectedPromotedAfterSignOff)
})
