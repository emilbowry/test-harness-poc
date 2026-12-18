import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { cancel } from "../../../../support/contracts/placement.mts"
import { cancelledPreviews } from "../../../../support/fixtures/placement.mts"

export default defineTest(cancel, cancelledPreviews, ({ input }, observed) => {
  assert.deepEqual(observed.initial, input.draft)
  const destination = input.trace.at(-1)!
  assert.equal(observed.preview.x, destination.x)
  assert.equal(observed.preview.y, destination.y)
  assert.deepEqual(observed.restored, input.draft)
})
