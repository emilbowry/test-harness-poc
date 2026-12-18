import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { overlappingHandoffs } from "../../../../../support/contracts/navigation.mts"
import { overlaps } from "../../../../../support/fixtures/navigation.mts"

export default defineTest(overlappingHandoffs, overlaps, ({ input }, result) => {
  assert.ok(result.pending)
  assert.equal(result.beforeReturn.workflow, input.second.workflow)
  assert.equal(result.afterReturn.workflow, input.second.workflow)
})
