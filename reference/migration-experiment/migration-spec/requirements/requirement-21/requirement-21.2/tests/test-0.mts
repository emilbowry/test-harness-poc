import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { textScanner } from "../../../../support/contracts/androidBridges.mts"
import { scannerCaptures } from "../../../../support/fixtures/androidBridges.mts"

export default defineTest(textScanner, scannerCaptures, (scenario, outcome) => {
  assert.deepEqual(outcome.lateMarkings, [])
  assert.deepEqual(outcome.forwardedMarkings, scenario.expectedMarkings)
  assert.equal(outcome.selectedDestination, scenario.expectedDestination)
})
