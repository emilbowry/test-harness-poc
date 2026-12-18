import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { localState } from "../../../../support/contracts/tooling.mts"
import { privatePaths } from "../../../../support/fixtures/tooling.mts"

export default defineTest(localState, privatePaths, (_, result) => {
  assert.equal(result.accepted, false)
  assert.equal(result.createdInside, false)
})
