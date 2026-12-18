import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { filter } from "../../../support/contracts/localdata.mts"
import { middleSelections } from "../../../support/fixtures/localdata.mts"

export default defineTest(filter, middleSelections, ({ input }, result) => {
  assert.deepEqual(new Set(result.initial), new Set(input.findings.map(row => row.id)))
  const middle = input.selections[0]!
  const matching = input.findings.filter(row => middle.values.includes(row.path[1]!.label!))
  assert.ok(result.selected)
  assert.deepEqual(new Set(result.selected), new Set(matching.map(row => row.id)))
})
