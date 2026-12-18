import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { recheck } from "../../../../support/contracts/admin.mts"
import { deniedAccounts } from "../../../../support/fixtures/admin.mts"

export default defineTest(recheck, deniedAccounts, ({ input }, history) => {
  assert.ok(history.denied && history.before > 0)
  assert.ok(history.admitted && history.after > history.before)
  assert.equal(history.signIns.length, 1)
  const granted = input.account.authority.memberships.filter(m => m.roles.includes("administrator"))
  assert.deepEqual(new Set(history.projects), new Set(granted.map(m => m.tenant)))
})
