import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { pending } from "../../../../support/contracts/archiveweb.mts"
import { interruptions } from "../../../../support/fixtures/archiveweb.mts"

export default defineTest(pending, interruptions, ({ input }, observed) => {
  const current = input.other ?? input.report
  const results = current.cycles.filter(cycle => cycle.asset.includes(input.next))
  const expected = new Set(results.map(cycle => cycle.completed))
  assert.deepEqual(new Set(observed.before), expected)
  assert.deepEqual(new Set(observed.after), expected)
})
