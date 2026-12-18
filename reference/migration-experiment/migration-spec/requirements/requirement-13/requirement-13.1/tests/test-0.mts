import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { firstPassword } from "../../../../support/contracts/password.mts"
import { journeys } from "../../../../support/fixtures/password.mts"

export default defineTest(firstPassword, () => journeys("abandon"), (_, observed) => {
  assert.ok(observed.loginReady)
  assert.equal(observed.resumable, false)
  assert.equal(observed.submissions.length, 0)
})
