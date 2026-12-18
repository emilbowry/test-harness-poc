import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { ranking } from "../../../../support/contracts/summaryweb.mts"
import { assetBurden } from "../../../../support/fixtures/summaryweb.mts"

export default defineTest(ranking, assetBurden, ({ input }, rows) => {
  const assets = Map.groupBy(input.report.cycles, cycle => cycle.asset)
  const totals = [...assets].map(([asset, cycles]) => ({
    asset, defects: cycles.flatMap(cycle => cycle.findings).length, cycles,
  }))
  const leader = totals.reduce((left, right) => left.defects > right.defects ? left : right)
  const first = rows.at(0)
  assert.ok(first)
  assert.equal(first.asset, leader.asset)
  assert.equal(first.defects, leader.defects)
  assert.deepEqual(new Set(first.destinations),
    new Set(leader.cycles.map(({ asset, branch, completed }) => ({ asset, branch, completed }))))
})
