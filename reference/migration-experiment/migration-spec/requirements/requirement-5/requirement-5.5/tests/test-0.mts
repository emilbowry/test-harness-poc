import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { review } from "../../../../support/contracts/archiveweb.mts"
import { reviews } from "../../../../support/fixtures/archiveweb.mts"

export default defineTest(review, reviews, ({ input }, observed) => {
  const selected = input.reviews[input.selected]!
  assert.equal(observed.status, selected.status)
  for (const review of input.reviews) {
    assert.equal(observed.comments.some(comment => comment.includes(review.comment)), review === selected)
  }
})
