import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { filter } from "../../../../support/contracts/placement.mts"
import { partialFilters } from "../../../../support/fixtures/placement.mts"

export default defineTest(filter, partialFilters, ({ input }, observed) => {
  const category = input.scene.categories.find(group => group.name === input.category)
  assert.ok(category)
  const all = new Set(input.scene.findings.map(row => row.id))
  const named = input.scene.findings.filter(row => category.options.includes(row.entry))
  assert.ok(named.length > 0 && named.length < all.size)
  assert.deepEqual(new Set(observed.initial), all)
  for (const row of named) assert.ok(observed.options.includes(row.entry))
  assert.deepEqual(new Set(observed.selected), new Set(named.map(row => row.id)))
  assert.deepEqual(new Set(observed.cleared), all)
})
