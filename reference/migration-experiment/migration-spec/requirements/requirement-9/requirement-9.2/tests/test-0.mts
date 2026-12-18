import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { quantity } from "../../../../support/contracts/placement.mts"
import { countedFindings } from "../../../../support/fixtures/placement.mts"

export default defineTest(quantity, countedFindings, ({ input }, observed) => {
  assert.ok(observed.initiallyOffered)
  assert.equal(observed.quantity, input.count)
  assert.equal(observed.offeredWithCount, false)
  assert.equal(observed.movingWithCount, false)
  assert.ok(observed.offeredAfterClear)
  assert.ok(observed.movingAfterClear)
})
