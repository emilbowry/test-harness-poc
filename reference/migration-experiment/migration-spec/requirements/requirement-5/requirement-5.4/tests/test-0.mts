import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { lookup } from "../../../../support/contracts/review.mts"
import { searches } from "../../../../support/fixtures/review.mts"

export default defineTest(lookup, searches, ({ input: { requested, past } }, found) => {
  const matches = requested.project === past.project && requested.workflow === past.workflow &&
    requested.completedAt === past.completedAt
  assert.deepEqual(found, matches ? past : null)
})
