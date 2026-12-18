import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { edit } from "../../../../../support/contracts/edit.mts"
import { selfEdits } from "../../../../../support/fixtures/edits.mts"

export default defineTest(edit, selfEdits, ({ input }, { writes }) => {
  if (input.toggle === "administrator") {
    assert.equal(writes.length, 0)
  } else {
    assert.ok(writes.length)
    for (const change of writes) {
      assert.ok(change.roles.includes("administrator"))
      assert.notEqual(change.roles.includes(input.toggle), input.target.roles.includes(input.toggle))
    }
  }
})
