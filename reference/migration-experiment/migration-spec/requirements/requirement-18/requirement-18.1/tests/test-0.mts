import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { active } from "../../../../support/contracts/localdata.mts"
import { siblingActivity } from "../../../../support/fixtures/localdata.mts"

export default defineTest(active, siblingActivity, ({ input }, observations) => {
  const expected = new Set([...input.advertised, ...input.held])
  assert.deepEqual(new Set(observations), expected)
})
