import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { relocate } from "../../../../support/contracts/placement.mts"
import { savedFindings } from "../../../../support/fixtures/placement.mts"

export default defineTest(relocate, savedFindings, ({ input }, observed) => {
  const saved = input.scene.findings.find(item => item.id === input.saved)
  assert.ok(saved)
  assert.deepEqual(observed.before, saved.point)
  const destination = input.trace.at(-1)!
  assert.equal(observed.preview.x, destination.x)
  assert.equal(observed.preview.y, destination.y)
  for (const point of [observed.persisted, observed.refreshed]) {
    assert.equal(point.x, destination.x)
    assert.equal(point.y, destination.y)
  }
})
