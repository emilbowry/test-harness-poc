import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { work } from "../../../../../support/contracts/work.mts"
import { duplicateSelections } from "../../../../../support/fixtures/work.mts"

export default defineTest(work, duplicateSelections, (_, results) => {
  assert.equal(results[0]!.status, 403)
  assert.equal(results[0]!.writes.length, 0)
})
