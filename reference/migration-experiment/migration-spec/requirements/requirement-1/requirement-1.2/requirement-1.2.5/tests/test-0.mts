import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { invitation } from "../../../../../support/contracts/invitation.mts"
import { invitations } from "../../../../../support/fixtures/invitations.mts"

export default defineTest(invitation, () => invitations("same"), ({ input }, { chosen, after }) => {
  assert.ok(after)
  for (const draft of [chosen, after]) {
    assert.deepEqual(new Set(draft.roles), new Set(input.selection))
    assert.equal(draft.email, input.email)
  }
})
