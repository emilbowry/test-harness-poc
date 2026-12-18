import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { deniedSpeech } from "../../../../support/contracts/annotation.mts"
import { denials } from "../../../../support/fixtures/annotation.mts"

export default defineTest(deniedSpeech, denials, ({ input }, outcome) => {
  assert.equal(outcome.text, input.typed)
  assert.equal(outcome.reason, input.issue)
  assert.ok(outcome.explanation?.trim())
})
