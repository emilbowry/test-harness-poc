import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { foreground } from "../../../../../support/contracts/session.mts"
import { denied } from "../../../../../support/fixtures/session.mts"

export default defineTest(foreground, denied, (_, result) => {
  assert.ok(result.checked, "The client returned to the foreground without revalidating access")
  assert.equal(result.sameWorker, false)
  assert.equal(result.active, undefined)
  assert.ok(result.signedOut)
  assert.ok(result.explanation?.trim())
})
