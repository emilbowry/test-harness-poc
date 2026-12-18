import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { signOffConfirmationContext } from "../../../../support/contracts/swiftRegressions.mts"
import { signOffContexts } from "../../../../support/fixtures/swiftRegressions.mts"

export default defineTest(signOffConfirmationContext, signOffContexts, ({ input }, actual) => {
  const dimensions = ["workflow", "configuration", "actor", "role", "opening"]
  actual.rejectedContexts.forEach((rejected, index) => {
    assert.ok(rejected, "Sign-off accepted a confirmation for another " + dimensions[index])
  })
  assert.ok(actual.rejectedDifferentDraftPresence)
  assert.ok(actual.rejectedDifferentOpening)
  assert.ok(actual.rejectedMissingToken)
  assert.ok(actual.newSignOffSucceeded)
  assert.equal(actual.recordedBoundaryDatum, input.openingID)
  assert.ok(actual.existingSignOffSucceeded)
  assert.equal(actual.existingBoundaryDatum, input.openingID)
  assert.ok(actual.revokedOnOpeningChange)
  assert.ok(actual.revokedOnDraftRemoval)
  assert.ok(actual.revokedOnEarlierDraft)
  assert.equal(actual.revokedSignOffCalls, 0)
})
