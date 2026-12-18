import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { filtered } from "../../../../../support/contracts/templates.mts"
import { filters } from "../../../../../support/fixtures/templates.mts"

export default defineTest(filtered, filters, ({ input }, result) => {
  assert.ok(result.before > 0)
  assert.ok(result.after < result.before)
  assert.deepEqual(new Set(result.offered), new Set(input.references.map(reference => reference.id)))
})
