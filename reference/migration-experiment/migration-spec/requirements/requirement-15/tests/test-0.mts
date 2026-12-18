import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { dictate } from "../../../support/contracts/annotation.mts"
import { transcripts } from "../../../support/fixtures/annotation.mts"

export default defineTest(dictate, transcripts, ({ input }, note) => {
  assert.equal(note.text, input.typed + " " + input.final)
  assert.deepEqual(note.fields, input.fields)
})
