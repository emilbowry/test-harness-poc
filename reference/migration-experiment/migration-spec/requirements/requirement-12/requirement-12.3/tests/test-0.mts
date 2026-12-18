import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { reopenEvidence } from "../../../../support/contracts/annotation.mts"
import { allowances } from "../../../../support/fixtures/annotation.mts"

export default defineTest(reopenEvidence, allowances, ({ input }, history) => {
  assert.deepEqual(history.reopened.toSorted(), input.charged.toSorted())
  const remaining = input.capacity - input.charged.length
  assert.equal(history.additions.length, input.incoming.length)
  for (const [i, held] of history.additions.entries()) {
    const admitted = input.incoming.slice(0, Math.min(i + 1, remaining))
    assert.deepEqual(held.toSorted(), [...input.charged, ...admitted].toSorted())
  }
})
