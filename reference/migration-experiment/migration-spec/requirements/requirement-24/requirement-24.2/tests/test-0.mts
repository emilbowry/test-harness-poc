import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { rootConfigurationPolicy } from "../../../../support/contracts/swiftRegressions.mts"
import { rootPolicyPayloads } from "../../../../support/fixtures/swiftRegressions.mts"

export default defineTest(rootConfigurationPolicy, rootPolicyPayloads, ({ expected, accepted }, actual) => {
  assert.equal(actual.accepted, accepted)
  if (!accepted) return
  assert.deepEqual(actual.decoded, expected)
  assert.ok(actual.encoded)
  const encoded: unknown = JSON.parse(actual.encoded)
  assert.ok(encoded && typeof encoded === "object")
  assert.deepEqual("projectPolicy" in encoded ? encoded.projectPolicy : undefined, expected)
})
