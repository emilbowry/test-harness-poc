import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { move } from "../../../../../support/contracts/localdata.mts"
import { outsideSurface } from "../../../../../support/fixtures/localdata.mts"

export default defineTest(move, outsideSurface, ({ input }, result) => {
  assert.deepEqual(result.before, input.initial)
  assert.equal(result.accepted, false)
  assert.deepEqual(result.after, result.before)
})
