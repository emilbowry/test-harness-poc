import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { scanUnit } from "../../../../support/contracts/navigation.mts"
import { unitSelections } from "../../../../support/fixtures/navigation.mts"

export default defineTest(scanUnit, unitSelections, ({ input }, result) => {
  const offered = new Set(result.options)
  const available = new Set(input.entries.map(({ view, vehicle }) => ({ view, vehicle })))
  assert.deepEqual(offered, available)
  const choice = input.entries.find(entry =>
    entry.view === input.choose.view && entry.vehicle === input.choose.vehicle)
  assert.ok(choice)
  assert.equal(result.opened, choice.workflow)
})
