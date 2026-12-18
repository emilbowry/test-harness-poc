import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { foreground } from "../../../../../support/contracts/session.mts"
import { revoked } from "../../../../../support/fixtures/session.mts"

export default defineTest(foreground, revoked, ({ input }, result) => {
  assert.ok(result.checked, "The client returned to the foreground without revalidating access")
  assert.equal(result.sameWorker, false)
  assert.equal(result.active, undefined)
  assert.equal(result.signedOut, false)
  assert.deepEqual(new Set(result.choices),
    new Set(input.remaining.map(stage => ({ project: input.project, stage }))))
})
