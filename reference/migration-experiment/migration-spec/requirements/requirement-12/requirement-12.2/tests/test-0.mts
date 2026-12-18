import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { editPhoto } from "../../../../support/contracts/annotation.mts"
import { cancelled } from "../../../../support/fixtures/annotation.mts"

export default defineTest(editPhoto, cancelled, ({ input }, edited) => {
  assert.deepEqual(edited.photos.toSorted(), input.charged.toSorted())
})
