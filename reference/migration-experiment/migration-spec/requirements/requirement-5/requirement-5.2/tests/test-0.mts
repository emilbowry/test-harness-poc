import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { compete } from "../../../../support/contracts/review.mts"
import { writers } from "../../../../support/fixtures/review.mts"

export default defineTest(compete, writers, ({ input }, result) => {
  assert.equal(result.accepted.filter(Boolean).length, 1)
  const winner = result.accepted.indexOf(true)
  assert.ok(result.conflicts[1 - winner])
  assert.equal(result.after.summary.status, input.changes[winner])
})
