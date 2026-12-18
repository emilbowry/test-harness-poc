import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { reopenedScan } from "../../../../../support/contracts/navigation.mts"
import { recaptures } from "../../../../../support/fixtures/navigation.mts"

export default defineTest(reopenedScan, recaptures, ({ target }, result) => {
  assert.deepEqual(result.stale, [])
  assert.deepEqual(new Set(result.fresh.map(request => request.vehicle)), new Set([target]))
})
