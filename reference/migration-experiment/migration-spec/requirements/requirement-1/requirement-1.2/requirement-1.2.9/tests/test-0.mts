import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { invitation } from "../../../../../support/contracts/invitation.mts"
import { invalidAddresses } from "../../../../../support/fixtures/invitations.mts"

export default defineTest(invitation, invalidAddresses, ({ input }, { chosen, posts }) => {
  assert.deepEqual(new Set(chosen.roles), new Set(input.selection))
  assert.equal(chosen.canSend, false)
  assert.equal(posts.length, 0)
})
