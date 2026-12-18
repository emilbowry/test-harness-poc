import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { credentialRenewalCoalescing } from "../../../../support/contracts/swiftRegressions.mts"
import { renewalScenarios } from "../../../../support/fixtures/swiftRegressions.mts"

export default defineTest(credentialRenewalCoalescing, renewalScenarios, ({ input }, actual) => {
  assert.equal(actual.coalescedRefreshCalls, 1)
  assert.deepEqual(actual.coalescedTokens, Array<string>(input.callerCount).fill(input.renewedToken))
  assert.equal(actual.replacedRefreshToken, input.replacementRefresh)
  assert.equal(actual.replacedCurrentToken, input.replacementToken)
  assert.equal(actual.credentialsEmptyAfterSignOut, true)
  assert.equal(actual.bearerRejectedAfterSignOut, true)
})
