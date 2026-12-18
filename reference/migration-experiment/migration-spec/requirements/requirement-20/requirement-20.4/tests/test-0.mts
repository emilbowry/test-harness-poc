import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { androidExport } from "../../../../support/contracts/androidExport.mts"
import { shareOutcomes } from "../../../../support/fixtures/androidExport.mts"

export default defineTest(androidExport, shareOutcomes, ({ expectedResult, expectShareLaunch }, observed) => {
  if (expectedResult === "coroutineCancelled") {
    assert.ok(observed.result === "cancelled" || observed.result === "coroutineCancelled")
  } else {
    assert.equal(observed.result, expectedResult)
  }
  assert.equal(observed.shareCalls.length, expectShareLaunch ? 1 : 0)
})
