import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { discovery } from "../../../support/contracts/directory.mts"
import { newGrants } from "../../../support/fixtures/directory.mts"

export default defineTest(discovery, newGrants, ({ input }, response) => {
  assert.equal(response.status, 200)
  assert.equal(response.memberships.length, input.account.authority.memberships.length)
  for (const grant of input.account.authority.memberships) {
    const current = response.memberships.find(m => m.subject === grant.subject && m.tenant === grant.tenant)
    assert.ok(current)
    assert.deepEqual(new Set(current.roles), new Set(grant.roles))
  }
})
