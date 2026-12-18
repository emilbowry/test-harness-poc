import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { acquisition } from "../../../../../support/contracts/session.mts"
import { delayed } from "../../../../../support/fixtures/session.mts"

export default defineTest(acquisition, delayed, ({ input }, result) => {
  const shortWaitElapsed = input.operation === "restore" && input.delayMs > input.restoreLimitMs
  assert.ok(result.requested)
  assert.equal(result.opened, !shortWaitElapsed)
  assert.equal(result.interrupted, shortWaitElapsed)
})
