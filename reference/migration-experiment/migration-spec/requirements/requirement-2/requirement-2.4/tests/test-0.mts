import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { trends } from "../../../../support/contracts/summaryweb.mts"
import { calendarGroups } from "../../../../support/fixtures/summaryweb.mts"

export default defineTest(trends, calendarGroups, ({ input }, periods) => {
  const groups = Map.groupBy(input.report.cycles, cycle => cycle.completed!.slice(0, 10))
  const expected = [...groups.keys()].sort().map(day => {
    const cycles = groups.get(day)!
    return { day, inspections: cycles.length, defects: cycles.flatMap(cycle => cycle.findings).length }
  })
  assert.deepEqual(periods.filter(period => period.inspections > 0 || period.defects > 0), expected)
})
