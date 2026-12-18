import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { filter } from "../../../../support/contracts/localdata.mts"
import { ambiguousLevels } from "../../../../support/fixtures/localdata.mts"

export default defineTest(filter, ambiguousLevels, ({ input, ambiguousId }, result) => {
  assert.deepEqual(new Set(result.initial), new Set(input.findings.map(row => row.id)))
  const choice = input.selections[0]!
  const level = result.filters.find(value => value.kind === choice.kind && value.depth === choice.depth)
  assert.ok(level)
  const labelled = input.findings.filter(row => {
    const part = row.path[choice.depth - 1]!
    return row.id !== ambiguousId && part.kind === choice.kind
  })
  assert.deepEqual(new Set(level.options), new Set(labelled.map(row => row.path[choice.depth - 1]!.label)))
  assert.ok(result.selected)
  assert.deepEqual(new Set(result.selected), new Set(labelled.map(row => row.id)))
})
