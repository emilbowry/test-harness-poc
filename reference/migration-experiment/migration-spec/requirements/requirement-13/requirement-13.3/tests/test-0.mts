import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { firstPassword } from "../../../../support/contracts/password.mts"
import { journeys } from "../../../../support/fixtures/password.mts"

export default defineTest(firstPassword, () => journeys("protected", "continue"), (_, observed) => {
  assert.ok(observed.submissions.length)
  assert.ok(observed.confirmation)
  assert.ok(observed.loginReady)
  assert.equal(observed.protectedRequests.length, 0)
})
