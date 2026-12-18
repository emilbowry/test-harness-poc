import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { marked } from "../../../../../support/contracts/templates.mts"
import { marks } from "../../../../../support/fixtures/templates.mts"

export default defineTest(marked, marks, ({ input }, result) => {
  assert.deepEqual(result.before, [input.selected])
  assert.equal(result.opening, input.opening)
  assert.equal(result.version, input.receipt.versionId)
  assert.deepEqual(result.after, [input.selected])
})
