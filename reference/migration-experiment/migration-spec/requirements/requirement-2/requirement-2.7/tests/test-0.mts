import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { views } from "../../../../support/contracts/summaryweb.mts"
import { sidesByAsset } from "../../../../support/fixtures/summaryweb.mts"

export default defineTest(views, sidesByAsset, ({ input }, columns) => {
  const expected = input.report.views.map(view => ({
    view, defects: input.report.cycles.filter(cycle => cycle.view === view)
      .flatMap(cycle => cycle.findings).length,
  }))
  assert.equal(columns.length, expected.length)
  assert.deepEqual(new Set(columns), new Set(expected))
})
