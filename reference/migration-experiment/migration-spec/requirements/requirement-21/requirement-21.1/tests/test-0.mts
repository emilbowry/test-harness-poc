import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { speechDictation } from "../../../../support/contracts/androidBridges.mts"
import { dictationFlows } from "../../../../support/fixtures/androidBridges.mts"

export default defineTest(speechDictation, dictationFlows, ({ input }, outcome) => {
  if (input.mode === "dictate") {
    assert.ok(outcome.requestedOffline)
    assert.ok(outcome.stopRequested)
    assert.deepEqual(outcome.committed, [input.finalTranscript])
    assert.equal(outcome.failure, null)
  } else {
    assert.deepEqual(outcome.committed, [])
    assert.ok(outcome.failure?.trim())
  }
})
