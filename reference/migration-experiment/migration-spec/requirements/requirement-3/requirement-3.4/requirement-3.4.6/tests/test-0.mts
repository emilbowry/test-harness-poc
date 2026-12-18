import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { boundary } from "../../../../../support/contracts/templates.mts"
import { replacements } from "../../../../../support/fixtures/templates.mts"

export default defineTest(boundary, replacements, ({ input }, result) => {
  assert.deepEqual(result.before, [input.selected])
  assert.equal(result.opening, input.change === "opening" ? input.nextOpening : input.opening)
  assert.equal(result.version, input.change === "version" ? input.replacement.versionId : input.receipt.versionId)
  assert.ok(result.offered.includes(input.selected))
  assert.deepEqual(result.after, [])
})
