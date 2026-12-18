import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { selection } from "../../../../support/contracts/summaryweb.mts"
import { dates } from "../../../../support/fixtures/summaryweb.mts"

export default defineTest(selection, dates, ({ input }, report) => {
  const { from, to } = input.interval
  const selected = input.report.cycles.filter(cycle => {
    const day = cycle.completed!.slice(0, 10)
    return from <= day && day <= to
  })
  assert.equal(report.inspections, selected.length)
  assert.deepEqual(new Set(report.destinations.map(link => link.completed)), new Set(selected.map(cycle => cycle.completed)))
})
