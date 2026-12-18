import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { isolation } from "../../../../../support/contracts/session.mts"
import { switches } from "../../../../../support/fixtures/session.mts"

export default defineTest(isolation, switches, ({ input }, result) => {
  const { first, second, reopened } = result
  assert.equal(first.role, input.selected)
  assert.equal(second.role, input.next)
  assert.equal(first.pending.length, 1)
  assert.deepEqual(second.pending, [])
  assert.equal(first.evidence, input.photo)
  assert.equal(second.evidence, undefined)
  assert.notEqual(first.store, second.store)
  assert.notEqual(first.key, second.key)
  assert.notEqual(first.lease, second.lease)
  assert.deepEqual(reopened, first)
})
