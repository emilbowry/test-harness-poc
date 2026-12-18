import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { reviewStatus } from "../../../../support/contracts/review.mts"
import { statusChanges } from "../../../../support/fixtures/review.mts"

export default defineTest(reviewStatus, statusChanges, ({ input }, { before, accepted, after }) => {
  assert.equal(before.status, input.original)
  assert.equal(accepted, input.includeVersion)
  if (input.includeVersion) {
    assert.equal(after.status, input.change)
    assert.ok(after.version > before.version)
  } else {
    assert.deepEqual(after, before)
  }
})
