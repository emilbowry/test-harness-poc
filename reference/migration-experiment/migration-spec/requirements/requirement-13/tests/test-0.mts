import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { firstPassword } from "../../../support/contracts/password.mts"
import { reloadedChallenges } from "../../../support/fixtures/password.mts"

export default defineTest(firstPassword, reloadedChallenges, ({ input }, observed) => {
  assert.ok(observed.submissions.length)
  for (const response of observed.submissions) {
    assert.equal(response.principal, input.principal)
    assert.equal(response.ticket, input.ticket)
    assert.equal(response.password, input.replacement)
  }
})
