import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { firstPassword } from "../../../../../support/contracts/password.mts"
import { fallbackConfirmations } from "../../../../../support/fixtures/password.mts"

export default defineTest(firstPassword, fallbackConfirmations, ({ input: { claims } }, observed) => {
  assert.ok(observed.submissions.length)
  assert.equal(observed.confirmation, claims.preferred_username?.trim() || claims.email?.trim() || "you")
})
