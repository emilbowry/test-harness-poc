import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { administer } from "../../../../support/contracts/settlement.mts"
import { evictions } from "../../../../support/fixtures/settlement.mts"

export default defineTest(administer, evictions, ({ input }, result) => {
  assert.deepEqual(new Set(result.before), new Set(input.members))
  for (const member of input.members) assert.ok(result.visibleBefore.some(row => row.includes(member)))
  assert.ok(result.accepted)
  assert.deepEqual(result.after, [])
  assert.equal(result.archived, false)
  assert.ok(result.saved.includes(input.evidence))
})
