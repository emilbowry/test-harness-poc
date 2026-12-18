import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { administer } from "../../../support/contracts/settlement.mts"
import { revoked } from "../../../support/fixtures/settlement.mts"

export default defineTest(administer, revoked, ({ input }, result) => {
  assert.deepEqual(new Set(result.before), new Set(input.members))
  for (const member of input.members) assert.ok(result.visibleBefore.some(row => row.includes(member)))
  assert.ok(result.accepted)
  const remaining = input.members.filter(subject => subject !== input.revoked)
  assert.deepEqual(new Set(result.after), new Set(remaining))
  if (!remaining.length) assert.ok(result.saved.includes(input.evidence))
})
