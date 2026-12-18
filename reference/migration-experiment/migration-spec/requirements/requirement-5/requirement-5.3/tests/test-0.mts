import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { annotate } from "../../../../support/contracts/review.mts"
import { placements } from "../../../../support/fixtures/review.mts"

export default defineTest(annotate, placements, ({ input }, result) => {
  const belongs = input.pin.node === input.past.finding && input.pin.datumId === input.past.datum
  assert.equal(result.accepted, belongs)
  assert.equal(result.evidenceChanged, false)
  if (belongs) {
    const saved = result.after.comments.find(value => value.text === input.text)
    assert.ok(saved)
    assert.deepEqual(saved.pin, input.pin)
    assert.equal(saved.author.subject, input.reviewers[0])
    assert.equal(Date.parse(saved.createdAt), Date.parse(input.now))
  } else {
    assert.equal(result.after.comments.length, 0)
  }
})
