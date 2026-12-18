import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { history } from "../../../../support/contracts/dashboardweb.mts"
import { separateHistories } from "../../../../support/fixtures/dashboardweb.mts"

export default defineTest(history, separateHistories, ({ input }, result) => {
  const { cycles } = input.report
  const target = cycles[input.selected]!
  const prior = cycles.flatMap((cycle, index) =>
    cycle.completed && cycle.completed < target.completed! && cycle.branch === target.branch &&
    cycle.asset === target.asset && cycle.view === target.view ? [index] : [])
  assert.equal(result.count, prior.length)
  assert.deepEqual(new Set(result.links.map(link => link.cycleIndex)), new Set(prior))
})
