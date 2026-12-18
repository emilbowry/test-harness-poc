import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { indicators } from "../../../../support/contracts/summaryweb.mts"
import { workloads } from "../../../../support/fixtures/summaryweb.mts"

export default defineTest(indicators, workloads, ({ input }, report) => {
  const cycles = input.report.cycles
  const completed = cycles.filter(cycle => cycle.completed !== null).length
  const findings = cycles.flatMap(cycle => cycle.findings)
  assert.equal(report.completed, completed)
  assert.equal(report.open, cycles.length - completed)
  assert.equal(report.defects, findings.length)
  assert.equal(report.high, findings.filter(finding => finding.severity === "high").length)
})
