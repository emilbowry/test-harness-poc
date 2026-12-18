import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { ranking } from "../../../../support/contracts/dashboardweb.mts"
import { scopes } from "../../../../support/fixtures/dashboardweb.mts"

export default defineTest(ranking, scopes, ({ input }, rows) => {
  const selected = input.report.cycles.filter(cycle => cycle.asset !== input.excluded && cycle.completed)
  const counts = new Map<string, Set<string>>()
  for (const cycle of selected) for (const item of cycle.findings) {
    const key = JSON.stringify([cycle.asset, item.label])
    const occurrences = counts.get(key) ?? new Set<string>()
    occurrences.add(cycle.completed!)
    counts.set(key, occurrences)
  }
  const recurring = [...counts].filter(([, cycles]) => cycles.size > 1)
  assert.equal(rows.length, recurring.length)
  assert.deepEqual(new Set(rows.map(row => JSON.stringify([row.asset, row.defect]))), new Set(recurring.map(([key]) => key)))
  for (const [index, row] of rows.entries()) {
    assert.equal(row.count, counts.get(JSON.stringify([row.asset, row.defect]))?.size)
    if (index > 0) assert.ok(rows[index - 1]!.count >= row.count)
  }
})
