import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { discovery } from "../../../support/contracts/directory.mts"
import { currentGrants } from "../../../support/fixtures/directory.mts"

export default defineTest(discovery, currentGrants, ({ multi }, response) => {
  assert.equal(response.status, 200)
  const found = response.memberships.find(m => m.subject === multi.subject && m.tenant === multi.tenant)
  assert.ok(found)
  assert.deepEqual(new Set(found.roles), new Set(multi.roles))
})
