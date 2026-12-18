import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { obsolete } from "../../../../../support/contracts/templates.mts"
import { refreshes } from "../../../../../support/fixtures/templates.mts"

export default defineTest(obsolete, refreshes, ({ input }, result) => {
  assert.ok(result.wasReady)
  assert.ok(result.refreshed)
  if (input.refresh === "unchanged") assert.ok(result.saved.some(point =>
    point.x === input.location.x && point.y === input.location.y && point.z === input.location.z))
  else assert.equal(result.saved.length, 0)
})
