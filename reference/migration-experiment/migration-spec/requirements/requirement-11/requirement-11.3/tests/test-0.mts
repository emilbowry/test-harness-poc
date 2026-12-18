import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { activeRepeats } from "../../../../support/contracts/dashboardweb.mts"
import { currentWork } from "../../../../support/fixtures/dashboardweb.mts"

export default defineTest(activeRepeats, currentWork, ({ input }, dashboard) => {
  const { cycles } = input.report
  for (const active of cycles.filter(cycle => cycle.completed === null)) {
    const history = cycles.filter(cycle => cycle.completed && cycle.completed < active.opened &&
      cycle.asset === active.asset && cycle.branch === active.branch && cycle.view === active.view)
    const recurring = active.findings.filter(item => history.some(cycle =>
      cycle.findings.some(previous => item.id === previous.id)))
    const display = dashboard.find(row => row.label.includes(active.asset))
    assert.ok(display, active.asset)
    assert.equal(display.count, recurring.length)
  }
})
