import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { repeat } from "../../../support/contracts/review.mts"
import { repetitions } from "../../../support/fixtures/review.mts"

export default defineTest(repeat, repetitions, ({ input }, result) => {
  assert.equal(result.before.summary.status, input.status)
  assert.equal(result.previous.summary.status, input.status)
  assert.equal(result.latest.summary.status, "Unreviewed")
})
