import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { edit } from "../../../../../support/contracts/edit.mts"
import { lastAdministrator } from "../../../../../support/fixtures/edits.mts"

export default defineTest(edit, lastAdministrator, (_, { writes }) => {
  assert.equal(writes.length, 0)
})
