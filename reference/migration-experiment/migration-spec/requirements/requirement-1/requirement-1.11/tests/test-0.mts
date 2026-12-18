import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { invitation } from "../../../../support/contracts/invitation.mts"
import { invitations } from "../../../../support/fixtures/invitations.mts"

export default defineTest(invitation, () => invitations("username"), ({ input }, { posts }) => {
  assert.ok(posts.length)
  for (const sent of posts) {
    assert.equal(sent.project, input.project)
    assert.equal(sent.username, input.username)
    assert.deepEqual(new Set(sent.roles), new Set(input.selection))
  }
})
