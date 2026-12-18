import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { edit } from "../../../../support/contracts/edit.mts"
import { retainedSeats } from "../../../../support/fixtures/edits.mts"

export default defineTest(edit, retainedSeats, ({ input }, history) => {
  const retained = input.target.roles.filter(role => role !== input.toggle)
  assert.ok(history.writes.length)
  for (const change of history.writes) assert.deepEqual(new Set(change.roles), new Set(retained))
})
