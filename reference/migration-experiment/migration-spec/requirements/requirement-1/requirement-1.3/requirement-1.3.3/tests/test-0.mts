import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { edit } from "../../../../../support/contracts/edit.mts"
import { confirmedEdits } from "../../../../../support/fixtures/edits.mts"

export default defineTest(edit, confirmedEdits, ({ input: { target, toggle } }, { writes }) => {
  const requested = new Set(target.roles)
  if (!requested.delete(toggle)) requested.add(toggle)
  assert.ok(writes.length)
  for (const change of writes) {
    assert.equal(change.project, target.tenant)
    assert.equal(change.subject, target.subject)
    assert.deepEqual(new Set(change.original), new Set(target.roles))
    assert.deepEqual(new Set(change.roles), requested)
  }
})
