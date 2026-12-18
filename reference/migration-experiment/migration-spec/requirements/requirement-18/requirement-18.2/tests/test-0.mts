import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { choose } from "../../../../support/contracts/localdata.mts"
import { siblingSelections } from "../../../../support/fixtures/localdata.mts"

export default defineTest(choose, siblingSelections, ({ input }, destination) => {
  assert.ok(destination)
  assert.equal(destination.subject, input.chosen)
  assert.deepEqual(destination.path, [input.project, input.unit, input.chosen])
})
