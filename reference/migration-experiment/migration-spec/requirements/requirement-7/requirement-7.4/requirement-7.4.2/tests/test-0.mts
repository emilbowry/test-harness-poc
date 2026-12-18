import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { busyScan } from "../../../../../support/contracts/navigation.mts"
import { interruptedChanges } from "../../../../../support/fixtures/navigation.mts"

export default defineTest(busyScan, interruptedChanges, (_, result) => {
  assert.ok(result.wasAvailable)
  assert.ok(result.outstanding)
  assert.deepEqual(result.requests, [])
})
