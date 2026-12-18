import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { filter } from "../../../../support/contracts/localdata.mts"
import { namedLevels } from "../../../../support/fixtures/localdata.mts"

export default defineTest(filter, namedLevels, ({ input }, result) => {
  assert.deepEqual(new Set(result.initial), new Set(input.findings.map(row => row.id)))
  for (const [kind, name] of Object.entries(input.displayNames)) {
    const level = result.filters.find(value => value.kind === kind)
    assert.equal(level?.title, name)
  }
})
