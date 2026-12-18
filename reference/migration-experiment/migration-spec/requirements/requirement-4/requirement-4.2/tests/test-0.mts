import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { restore } from "../../../../support/contracts/lifecycle.mts"
import { restores } from "../../../../support/fixtures/lifecycle.mts"

export default defineTest(restore, restores, ({ input }, effects) => {
  const valid = input.pause === input.generation && input.available.includes(input.snapshot)
  assert.deepEqual(effects.restore, valid ? [input.snapshot] : [])
  if (!valid) assert.equal(effects.adopted, false)
})
