import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { firstPassword } from "../../../../support/contracts/password.mts"
import { separateTabs } from "../../../../support/fixtures/password.mts"

export default defineTest(firstPassword, separateTabs, ({ input }, observed) => {
  assert.equal(observed.resumable, false)
  assert.ok(observed.submissions.length)
  for (const submission of observed.submissions) {
    assert.equal(submission.principal, input.principal)
    assert.equal(submission.ticket, input.ticket)
    assert.equal(submission.password, input.replacement)
  }
})
