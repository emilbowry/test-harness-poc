import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { hierarchy } from "../../../../support/contracts/summaryweb.mts"
import { intermediateProjects } from "../../../../support/fixtures/summaryweb.mts"
import { visible } from "../../../../support/assertions/visible.mts"

export default defineTest(hierarchy, intermediateProjects, ({ input }, result) => {
  const { cycles, names, project, routes } = input.report
  assert.equal(result.occurrences, 1)
  assert.ok(result.tree.includes(names[project] ?? project))
  for (const path of Object.values(routes!)) {
    for (const container of path) assert.ok(!result.tree.includes(container.id))
  }
  visible(result.before, cycles)
  visible(result.excluded, cycles.filter(cycle => cycle.asset !== input.asset))
  visible(result.restored, cycles)
})
