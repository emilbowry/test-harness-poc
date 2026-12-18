import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { phases } from "../../../../support/contracts/summaryweb.mts"
import { renamedPhases } from "../../../../support/fixtures/summaryweb.mts"

export default defineTest(phases, renamedPhases, ({ input }, labels) => {
  const { cycles, roles, names } = input.report
  for (const cycle of cycles.filter(cycle => cycle.completed === null)) {
    const stage = roles[cycle.phase]!
    assert.ok(labels.includes(names[stage] ?? stage))
  }
})
