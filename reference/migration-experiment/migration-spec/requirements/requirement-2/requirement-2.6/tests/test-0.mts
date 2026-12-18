import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { categories } from "../../../../support/contracts/summaryweb.mts"
import { categoryMixes } from "../../../../support/fixtures/summaryweb.mts"

export default defineTest(categories, categoryMixes, ({ input }, rows) => {
  const findings = input.report.cycles.flatMap(cycle => cycle.findings)
  const totals = [...Map.groupBy(findings, item => item.label)].map(([category, items]) => ({
    category, low: items.filter(item => item.severity === "low").length,
    medium: items.filter(item => item.severity === "medium").length,
    high: items.filter(item => item.severity === "high").length,
  }))
  assert.deepEqual(new Set(rows), new Set(totals))
})
