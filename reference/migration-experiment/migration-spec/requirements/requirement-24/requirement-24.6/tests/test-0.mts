import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { workspaceSwitchRetention } from "../../../../support/contracts/swiftRegressions.mts"
import { workspaceSwitchCases } from "../../../../support/fixtures/swiftRegressions.mts"

export default defineTest(workspaceSwitchRetention, workspaceSwitchCases, ({ input }, actual) => {
  assert.equal(actual.firstProject, input.projectA)
  assert.equal(actual.suspendedDeliveryDuringSwitch, true)
  assert.equal(actual.duringSwitchVisibleProject, input.projectA)
  assert.equal(actual.secondProject, input.projectB)
  assert.equal(actual.returnedProject, input.projectA)
  assert.equal(actual.firstProjectPending.length, 1)
  assert.deepEqual(actual.secondProjectPending, [])
  assert.deepEqual(actual.returnedProjectPending, actual.firstProjectPending)
  assert.notEqual(actual.firstLease, actual.secondLease)
  assert.equal(actual.returnedLease, actual.firstLease, "Returning to the same scope changed its in-process lease")
})
