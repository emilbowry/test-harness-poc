import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { snagDrag } from "../../../../support/contracts/androidBridges.mts"
import { diagramDrags } from "../../../../support/fixtures/androidBridges.mts"

export default defineTest(snagDrag, diagramDrags, ({ input, target }, outcome) => {
  const [x, y, depth] = outcome.preview
  assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1)
  // Compare at the resolution of the pointer, within half a canvas pixel.
  assert.ok(Math.abs(x - target[0]) * input.canvasWidth <= 0.5)
  assert.ok(Math.abs(y - target[1]) * input.canvasHeight <= 0.5)
  assert.equal(depth, input.initial[2])

  if (input.action === "confirm") {
    assert.ok(outcome.committed)
    assert.deepEqual(outcome.final, outcome.preview)
  } else {
    assert.equal(outcome.committed, false)
    assert.deepEqual(outcome.final, input.initial)
  }
})
