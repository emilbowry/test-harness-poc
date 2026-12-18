import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { invitation } from "../../../../../support/contracts/invitation.mts"
import { invitations } from "../../../../../support/fixtures/invitations.mts"

export default defineTest(invitation, () => invitations("reject"), ({ input }, { during, after, posts }) => {
  assert.ok(during && after && posts.length >= 2)
  for (const draft of [during, ...posts]) {
    assert.equal(draft.email, input.email)
    assert.deepEqual(new Set(draft.roles), new Set(input.selection))
  }
  assert.equal(after.roles.length, 0)
  assert.equal(after.email, "")
})
