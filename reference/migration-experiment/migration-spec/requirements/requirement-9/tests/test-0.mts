import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { moveNew } from "../../../support/contracts/placement.mts"
import { newFindings } from "../../../support/fixtures/placement.mts"

export default defineTest(moveNew, newFindings, ({ input }, observed) => {
  assert.deepEqual(observed.initial, input.draft)
  const destination = input.trace.at(-1)!
  assert.equal(observed.preview.x, destination.x)
  assert.equal(observed.preview.y, destination.y)
  assert.deepEqual(observed.restored, {
    ...input.draft, point: { ...input.draft.point, x: destination.x, y: destination.y },
  })
})
