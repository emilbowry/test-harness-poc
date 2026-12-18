import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { utcInstantOrdering } from "../../../support/contracts/localdataRegressions.mts"
import { utcInstantCases } from "../../../support/fixtures/localdataRegressions.mts"

export default defineTest(utcInstantOrdering, utcInstantCases, (scenario, outcome) => {
  const { input } = scenario
  assert.deepEqual(
    outcome.orderedBoundaries.map(entry => entry.datum),
    scenario.expectedBoundaryOrder,
  )
  const expectedById = new Map([
    ...input.boundaries.map(entry => [entry.id, entry.createdAt] as const),
    ...input.findingDatums.map(entry => [entry.id, entry.createdAt] as const),
  ])
  for (const entry of outcome.orderedBoundaries) {
    assert.equal(entry.createdAt, expectedById.get(entry.datum))
  }
  for (const [id, rawCreatedAt] of expectedById) {
    assert.equal(outcome.storedCreatedAts[id], rawCreatedAt)
  }
  assert.deepEqual(outcome.subtreeAtCutoff, scenario.expectedSubtreeAtCutoff)
  assert.deepEqual(
    outcome.actionResults,
    scenario.expectedApplied,
  )
})
