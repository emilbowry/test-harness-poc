import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { scanVehicle } from "../../../../../support/contracts/navigation.mts"
import { siblingScans } from "../../../../../support/fixtures/navigation.mts"

export default defineTest(scanVehicle, siblingScans, ({ target }, result) => {
  assert.ok(result.originalViews.length > 0)
  assert.deepEqual(new Set(result.requests.map(request => request.vehicle)), new Set([target]))
  for (const request of result.requests) assert.equal(request.views, result.originalViews)
  if (result.loaded) {
    assert.equal(result.loaded.vehicle, target)
    assert.equal(result.loaded.views, result.originalViews)
  }
})
