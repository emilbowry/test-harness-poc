import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { filter } from "../../../../support/contracts/localdata.mts"
import { repeatedKinds } from "../../../../support/fixtures/localdata.mts"

export default defineTest(filter, repeatedKinds, ({ input }, result) => {
  assert.deepEqual(new Set(result.initial), new Set(input.findings.map(row => row.id)))
  const expected = input.findings.filter(row => input.selections.every(choice => {
    const level = row.path[choice.depth - 1]!
    return level.kind === choice.kind && level.label !== null && choice.values.includes(level.label)
  }))
  assert.ok(result.selected)
  assert.deepEqual(new Set(result.selected), new Set(expected.map(row => row.id)))
})
