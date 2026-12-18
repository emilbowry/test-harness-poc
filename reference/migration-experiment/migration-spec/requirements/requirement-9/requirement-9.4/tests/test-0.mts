import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { move } from "../../../../support/contracts/localdata.mts"
import { positions } from "../../../../support/fixtures/localdata.mts"

export default defineTest(move, positions, ({ input }, result) => {
  assert.deepEqual(result.before, input.initial)
  assert.ok(result.accepted)
  assert.deepEqual(result.after, [input.x, input.y, input.initial[2]])
})
