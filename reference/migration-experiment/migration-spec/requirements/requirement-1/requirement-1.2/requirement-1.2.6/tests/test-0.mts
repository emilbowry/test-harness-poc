import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { invitation } from "../../../../../support/contracts/invitation.mts"
import { invitations } from "../../../../../support/fixtures/invitations.mts"

export default defineTest(invitation, () => invitations("send"), ({ input }, { posts }) => {
  const rank = (role: string) => role === "administrator" ? -1 : Number(role.split(":")[1])
  const canonical = input.selection.toSorted((a, b) => rank(a) - rank(b))
  assert.ok(posts.length)
  for (const sent of posts) {
    assert.equal(sent.email, input.email.trim())
    assert.equal(sent.project, input.project)
    assert.equal(sent.username, undefined)
    assert.deepEqual(sent.roles, canonical)
  }
})
