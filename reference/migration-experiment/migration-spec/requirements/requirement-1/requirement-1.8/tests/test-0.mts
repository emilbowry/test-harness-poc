import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { capacity } from "../../../../support/contracts/directory.mts"
import { atCapacity } from "../../../../support/fixtures/directory.mts"

export default defineTest(capacity, atCapacity, (_, observed) => {
  assert.equal(observed.status, 409)
  assert.ok(observed.noStore)
  assert.equal(observed.written, false)
})
