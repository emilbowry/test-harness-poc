import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { history } from "../../../../support/contracts/dashboardweb.mts"
import { bouncedWork } from "../../../../support/fixtures/dashboardweb.mts"

export default defineTest(history, bouncedWork, ({ input }, result) => {
  const previous = input.report.cycles.filter((_, index) => index !== input.selected)
  const completions = new Set(previous.map(cycle => cycle.completed))
  assert.equal(result.count, completions.size)
  assert.deepEqual(new Set(result.links.map(link => link.completed)), completions)
})
