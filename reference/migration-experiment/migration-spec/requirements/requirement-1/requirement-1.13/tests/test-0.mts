import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { firstPassword } from "../../../../support/contracts/password.mts"
import { challengedAliases } from "../../../../support/fixtures/password.mts"

export default defineTest(firstPassword, challengedAliases, ({ input }, observed) => {
  assert.ok(observed.signIns.length)
  assert.ok(observed.submissions.length)
  for (const response of observed.submissions) assert.equal(response.principal, input.principal)
})
