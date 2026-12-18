import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { foreground } from "../../../../../support/contracts/session.mts"
import { interrupted } from "../../../../../support/fixtures/session.mts"

export default defineTest(foreground, interrupted, ({ input }, result) => {
  assert.ok(result.checked, "The client returned to the foreground without revalidating access")
  assert.ok(result.sameWorker)
  assert.deepEqual(result.active, { project: input.project, stage: input.selected })
  assert.ok(result.dirty)
  assert.equal(result.notes, input.draft)
})
