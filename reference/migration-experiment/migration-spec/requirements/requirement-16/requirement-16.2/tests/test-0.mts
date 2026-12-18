import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { localState } from "../../../../support/contracts/tooling.mts"
import { checkouts } from "../../../../support/fixtures/tooling.mts"

export default defineTest(localState, checkouts, (_, result) => {
  assert.ok(result.accepted)
  assert.equal(result.states.length, 2)
  assert.ok(result.states.every(state => state.created))
  assert.equal(new Set(result.states.map(state => state.cache)).size, 1)
  assert.equal(new Set(result.states.map(state => state.checkout)).size, 2)
})
