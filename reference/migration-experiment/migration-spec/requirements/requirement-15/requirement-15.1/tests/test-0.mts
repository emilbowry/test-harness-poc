import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { stopRecording } from "../../../../support/contracts/annotation.mts"
import { corrections } from "../../../../support/fixtures/annotation.mts"

export default defineTest(stopRecording, corrections, ({ input }, outcome) => {
  assert.ok(outcome.stopReceived)
  assert.equal(outcome.saved, input.typed + " " + input.final)
})
