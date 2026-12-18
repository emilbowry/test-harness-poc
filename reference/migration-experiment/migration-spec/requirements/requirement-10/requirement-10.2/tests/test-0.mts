import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { administer } from "../../../../support/contracts/settlement.mts"
import { closures } from "../../../../support/fixtures/settlement.mts"

export default defineTest(administer, closures, ({ input }, result) => {
  assert.deepEqual(new Set(result.before), new Set(input.members))
  for (const member of input.members) assert.ok(result.visibleBefore.some(row => row.includes(member)))
  assert.ok(result.accepted)
  assert.ok(result.archived)
  assert.equal(result.after?.length ?? 0, 0)
})
