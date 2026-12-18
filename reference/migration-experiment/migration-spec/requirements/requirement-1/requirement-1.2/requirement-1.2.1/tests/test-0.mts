import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { invitation } from "../../../../../support/contracts/invitation.mts"
import { invitations } from "../../../../../support/fixtures/invitations.mts"

export default defineTest(invitation, () => invitations("outage"), ({ input }, history) => {
  assert.ok(history.chosen.canSend && history.failedReads > 0)
  assert.ok(history.during && history.after)
  assert.equal(history.during.canSend, false)
  assert.equal(history.postCountDuringFailure, 0)
  assert.ok(history.after.canSend && history.posts.length)
  for (const draft of [history.during, history.after, ...history.posts]) {
    assert.deepEqual(new Set(draft.roles), new Set(input.selection))
    assert.equal(draft.email, input.email)
  }
})
