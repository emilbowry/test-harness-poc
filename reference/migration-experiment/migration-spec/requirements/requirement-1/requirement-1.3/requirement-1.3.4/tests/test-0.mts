import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { edit } from "../../../../../support/contracts/edit.mts"
import { unavailableSeats } from "../../../../../support/fixtures/edits.mts"

export default defineTest(edit, unavailableSeats, (_, { writes }) => {
  assert.equal(writes.length, 0)
})
