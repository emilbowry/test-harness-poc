import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { runtimeEndpoint } from "../../../../support/contracts/swiftRegressions.mts"
import { endpointAddresses } from "../../../../support/fixtures/swiftRegressions.mts"

export default defineTest(runtimeEndpoint, endpointAddresses, ({ endpoint }, actual) => {
  if (endpoint === null) return assert.equal(actual, null)
  assert.ok(actual)
  assert.equal(actual.replace(/^https:/i, "https:"), endpoint)
})
