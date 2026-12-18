import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { recovery } from "../../../../../support/contracts/templates.mts"
import { cached } from "../../../../../support/fixtures/templates.mts"

export default defineTest(recovery, cached, ({ input }, rows) => {
  for (const reference of input.references) {
    const reopened = rows.find(row => row.id === reference.id)
    assert.ok(reopened)
    assert.equal(reopened.guidance, reference.guidance)
    assert.deepEqual(new Set(reopened.photos), new Set(reference.photos))
  }
})
