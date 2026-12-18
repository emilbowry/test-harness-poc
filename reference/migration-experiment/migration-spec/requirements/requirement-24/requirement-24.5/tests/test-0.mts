import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { observationReconnect } from "../../../../support/contracts/swiftRegressions.mts"
import { observationReconnectCases } from "../../../../support/fixtures/swiftRegressions.mts"

export default defineTest(observationReconnect, observationReconnectCases, (_, actual) => {
  const [initial, acknowledged, invalid, committed] = actual.backoffDelaysSeconds
  assert.ok(initial !== undefined && initial > 0)
  assert.ok(acknowledged !== undefined && acknowledged > initial, "Acknowledgement reset backoff")
  assert.ok(invalid !== undefined && invalid >= acknowledged, "An invalid frame reset backoff")
  assert.ok(actual.reconciledCommits > 0)
  assert.equal(committed, initial)
})
