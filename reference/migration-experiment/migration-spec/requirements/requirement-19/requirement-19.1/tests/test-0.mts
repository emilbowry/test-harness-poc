import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { fcmRegistration, type SeededInstallation } from "../../../../support/contracts/androidHandoff.mts"
import { fcmRegistrations } from "../../../../support/fixtures/androidHandoff.mts"

export default defineTest(fcmRegistration, fcmRegistrations, ({ input }, observed) => {
  const expected = new Map<string, SeededInstallation>()
  for (const entry of input.initial) expected.set(entry.installationId, entry)
  assert.equal(observed.steps.length, input.steps.length)
  for (const [index, step] of input.steps.entries()) {
    const result = observed.steps[index]!
    assert.ok(result.accepted, "The installation registration was rejected")
    expected.set(step.installationId, step)
    assert.equal(result.active.length, expected.size)
    assert.deepEqual(new Set(result.active), new Set([...expected.values()].map(
      ({ installationId, subject, platform, token }) => ({ installationId, subject, platform, token }),
    )))
  }
})
