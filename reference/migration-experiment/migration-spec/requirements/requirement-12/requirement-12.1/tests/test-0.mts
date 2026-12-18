import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { editPhoto } from "../../../../support/contracts/annotation.mts"
import { confirmed } from "../../../../support/fixtures/annotation.mts"

export default defineTest(editPhoto, confirmed, ({ input }, edited) => {
  assert.ok(!edited.photos.includes(edited.source))
  assert.ok(edited.sampled)
  assert.deepEqual(edited.photos.toSorted(), [...input.charged, edited.sampled.photo].toSorted())
  assert.ok(edited.sampled.acrossMark < edited.sampled.away)
  assert.ok(edited.sampled.away > input.shade / 2)
})
