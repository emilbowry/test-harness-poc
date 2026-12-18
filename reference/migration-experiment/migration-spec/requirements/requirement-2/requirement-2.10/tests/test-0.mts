import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { positions } from "../../../../support/contracts/summaryweb.mts"
import { carSequences } from "../../../../support/fixtures/summaryweb.mts"

export default defineTest(positions, carSequences, ({ input }, counts) => {
  const expected = input.report.assets.map(asset =>
    input.report.cycles.filter(cycle => cycle.asset === asset).flatMap(cycle => cycle.findings).length)
  assert.deepEqual(counts, expected)
})
