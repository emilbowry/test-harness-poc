import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { invitation } from "../../../../../support/contracts/invitation.mts"
import { unavailableRosters } from "../../../../../support/fixtures/invitations.mts"

export default defineTest(invitation, unavailableRosters, ({ input }, { failedReads, posts, chosen, during }) => {
  assert.ok(failedReads && posts.length)
  assert.ok((during ?? chosen).canSend)
  for (const sent of posts) {
    assert.equal(sent.project, input.project)
    assert.equal(sent.email, input.email)
    assert.deepEqual(new Set(sent.roles), new Set(input.selection))
  }
})
