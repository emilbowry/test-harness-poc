import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { selection } from "../../../../support/contracts/archiveweb.mts"
import { limits } from "../../../../support/fixtures/archiveweb.mts"

export default defineTest(selection, limits, ({ input }, selected) => {
  const cycles = input.order.map(index => input.report.cycles[index]!.completed!)
  const allowed = new Set(cycles.slice(0, 10))
  assert.equal(allowed.size, 10)
  assert.deepEqual(new Set(selected.atLimit), allowed)
  assert.deepEqual(new Set(selected.attempted), allowed)
  allowed.delete(input.report.cycles[input.remove]!.completed!)
  assert.deepEqual(new Set(selected.removed), allowed)
  allowed.add(cycles[10]!)
  assert.deepEqual(new Set(selected.replaced), allowed)
})
