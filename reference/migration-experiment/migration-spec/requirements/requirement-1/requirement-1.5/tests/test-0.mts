import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { firstPassword } from "../../../../support/contracts/password.mts"
import { namedConfirmations } from "../../../../support/fixtures/password.mts"

export default defineTest(firstPassword, namedConfirmations, ({ input }, observed) => {
  assert.ok(observed.submissions.length)
  assert.equal(observed.confirmation, input.claims.name)
})
