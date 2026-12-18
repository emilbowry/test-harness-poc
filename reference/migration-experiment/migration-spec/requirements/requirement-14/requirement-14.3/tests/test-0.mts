import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { discovery } from "../../../../support/contracts/directory.mts"
import { withdrawnGrants } from "../../../../support/fixtures/directory.mts"

export default defineTest(discovery, withdrawnGrants, ({ input }, response) => {
  assert.equal(response.status, 200)
  const current = input.account.authority.memberships
  assert.equal(response.memberships.length, current.length)
  for (const grant of current) {
    const committed = response.memberships.find(m => m.subject === grant.subject && m.tenant === grant.tenant)
    assert.ok(committed)
    assert.deepEqual(new Set(grant.roles), new Set(committed.roles))
  }
})
