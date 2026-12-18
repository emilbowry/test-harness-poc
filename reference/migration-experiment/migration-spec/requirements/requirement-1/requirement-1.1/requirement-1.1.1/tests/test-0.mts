import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { readAccount } from "../../../../../support/contracts/memberships.mts"
import { mixedAccounts } from "../../../../../support/fixtures/memberships.mts"

export default defineTest(readAccount, mixedAccounts, ({ multi }, memberships) => {
  const decoded = memberships.find(m => m.subject === multi.subject && m.tenant === multi.tenant)
  assert.ok(decoded)
  assert.deepEqual(new Set(decoded.roles), new Set(multi.roles))
})
