import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { indicators } from "../../../support/contracts/summaryweb.mts"
import { repeatedCycles } from "../../../support/fixtures/summaryweb.mts"

export default defineTest(indicators, repeatedCycles, ({ input }, report) => {
  const { cycles } = input.report
  const completed = cycles.filter(cycle => cycle.completed !== null)
  const active = cycles.filter(cycle => !cycle.completed && !completed.some(archive =>
    cycle.branch === archive.branch && cycle.asset === archive.asset && cycle.view === archive.view &&
    cycle.opened === archive.opened))
  assert.equal(report.completed, completed.length)
  assert.equal(report.open, active.length)
  assert.equal(report.defects, [...completed, ...active].reduce((sum, cycle) => sum + cycle.findings.length, 0))
})
