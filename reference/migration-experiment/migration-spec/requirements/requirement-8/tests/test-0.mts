import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { discovery } from "../../../support/contracts/archiveweb.mts"
import { searches } from "../../../support/fixtures/archiveweb.mts"

export default defineTest(discovery, searches, ({ input }, found) => {
  const matching = input.report.cycles.filter(cycle => cycle.asset.includes(input.search))
  const from = matching.filter(cycle => cycle.completed!.slice(0, 10) >= input.from)
  const within = from.filter(cycle => cycle.completed!.slice(0, 10) <= input.through)
  const asset = within.filter(cycle => cycle.asset === input.asset)
  const view = asset.filter(cycle => cycle.view === input.view)
  for (const [actual, expected] of [
    [found.text, matching], [found.lower, from], [found.interval, within],
    [found.asset, asset], [found.view, view],
  ] as const) {
    assert.deepEqual(new Set(actual), new Set(expected.map(cycle => cycle.completed)))
  }
})
