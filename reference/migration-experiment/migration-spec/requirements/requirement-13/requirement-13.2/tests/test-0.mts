import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { firstPassword } from "../../../../support/contracts/password.mts"
import { journeys } from "../../../../support/fixtures/password.mts"

export default defineTest(firstPassword, () => journeys("absent", "expired"), ({ input }, observed) => {
  if (input.action === "expired") assert.ok(observed.submissions.length)
  assert.ok(observed.loginReady)
})
