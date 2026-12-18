import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { invitation } from "../../../../../support/contracts/invitation.mts"
import { selectionLimits } from "../../../../../support/fixtures/invitations.mts"

export default defineTest(invitation, selectionLimits, ({ input }, { chosen, during, after }) => {
  assert.ok(during && after)
  const full = input.selection.slice(0, 16)
  const retained = full.slice(1)
  assert.deepEqual(new Set(chosen.roles), new Set(full))
  assert.deepEqual(new Set(during.roles), new Set(retained))
  assert.deepEqual(new Set(after.roles), new Set([...retained, input.selection[16]]))
})
