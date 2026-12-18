import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { visitScopedClosure } from "../../../../support/contracts/localdataRegressions.mts"
import { visitScopedClosureCases } from "../../../../support/fixtures/localdataRegressions.mts"

export default defineTest(visitScopedClosure, visitScopedClosureCases, ({ input }, outcome) => {
  assert.equal(outcome.placeholderPresent, true)
  assert.equal(outcome.olderBoundaryClosed, true)
  assert.equal(outcome.olderFindingClosed, true)
  if (input.scenario === "currentClosure") {
    assert.deepEqual(outcome.membersAfter, [])
    assert.equal(outcome.newerBoundaryClosed, true)
    assert.equal(outcome.newerFindingClosed, true)
    assert.equal(outcome.draftPresent, false)
    assert.equal(outcome.protoPresent, false)
  } else {
    assert.deepEqual(outcome.membersAfter, [input.subject])
    assert.equal(outcome.newerBoundaryClosed, false)
    assert.equal(outcome.newerFindingClosed, false)
    assert.equal(outcome.draftPresent, true)
    assert.equal(outcome.protoPresent, true)
  }
})
