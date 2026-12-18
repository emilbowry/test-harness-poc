import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { leaveRecording } from "../../../../support/contracts/annotation.mts"
import { departures } from "../../../../support/fixtures/annotation.mts"

export default defineTest(leaveRecording, departures, ({ input }, outcome) => {
  assert.ok(outcome.stopped)
  assert.equal(outcome.text, input.next)
})
