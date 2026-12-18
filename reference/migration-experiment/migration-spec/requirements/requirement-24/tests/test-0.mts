import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { sessionWindow } from "../../../support/contracts/swiftRegressions.mts"
import { sessionWindows } from "../../../support/fixtures/swiftRegressions.mts"

export default defineTest(sessionWindow, sessionWindows, ({ input, opening, deadline }, expired) => {
  const expected = input.probesMs.map(ms => Math.round(ms) < opening || Math.round(ms) >= deadline)
  assert.deepEqual(expired, expected)
})
