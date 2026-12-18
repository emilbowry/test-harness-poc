import assert from "node:assert/strict"
import { configurationAccess } from "../../../../../support/contracts/directory.mts"
import { rootRequests } from "../../../../../support/fixtures/directory.mts"
import { defineTest } from "../../../../../support/specification.mts"

export default defineTest(configurationAccess, rootRequests, ({ input }, response) => {
  const member = input.account.authority.memberships.some(m => m.tenant === input.project)
  if (member) {
    assert.ok(response.status >= 200 && response.status < 300)
    assert.equal(response.root, input.project)
  } else {
    assert.equal(response.status, 403)
    assert.equal(response.root, null)
  }
})
