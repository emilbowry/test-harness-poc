import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { invitation } from "../../../../../support/contracts/invitation.mts"
import { invitations } from "../../../../../support/fixtures/invitations.mts"

export default defineTest(invitation, () => invitations("change"), ({ input }, { chosen, after }) => {
  assert.ok(after)
  assert.deepEqual(new Set(chosen.roles), new Set(input.selection))
  assert.equal(after.roles.length, 0)
  assert.equal(after.email, input.email)
})
