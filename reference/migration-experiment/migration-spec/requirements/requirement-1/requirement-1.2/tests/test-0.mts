import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { invitation } from "../../../../support/contracts/invitation.mts"
import { invitations } from "../../../../support/fixtures/invitations.mts"

export default defineTest(invitation, () => invitations("empty"), (_, history) => {
  assert.equal(history.opened.email, "")
  assert.equal(history.opened.username, "")
  for (const state of [history.opened, history.initial]) {
    assert.equal(state.roles.length, 0)
    assert.equal(state.canSend, false)
  }
  assert.equal(history.emptyPosts, 0)
})
