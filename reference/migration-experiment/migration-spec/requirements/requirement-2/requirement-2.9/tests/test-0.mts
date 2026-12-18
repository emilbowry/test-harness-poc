import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { grid } from "../../../../support/contracts/summaryweb.mts"
import { surfaces } from "../../../../support/fixtures/summaryweb.mts"

export default defineTest(grid, surfaces, ({ input }, cells) => {
  const located = input.report.cycles.flatMap(cycle => cycle.findings)
    .flatMap(item => item.position ? [item.position] : [])
  const first = located.filter(([x, y]) => x < 1 / 4 && y < 1 / 2)
  const last = located.filter(([x, y]) => x >= 3 / 4 && y >= 1 / 2)
  assert.equal(cells.find(entry => entry.cell === 1)?.defects, first.length)
  assert.equal(cells.find(entry => entry.cell === 8)?.defects, last.length)
  assert.equal(cells.reduce((sum, cell) => sum + cell.defects, 0), located.length)
})
