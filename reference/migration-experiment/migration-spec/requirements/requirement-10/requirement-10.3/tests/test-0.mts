import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { recovery } from "../../../../support/contracts/dashboardweb.mts"
import { interrupted } from "../../../../support/fixtures/dashboardweb.mts"

export default defineTest(recovery, interrupted, ({ input }, result) => {
  for (const person of input.participants) {
    assert.ok(result.before.some(row => row.includes(person.displayName)))
  }
  assert.equal(result.successDuringInterruption, false)
  if (input.interruption === "changed") {
    assert.ok(result.reconciled.some(row => row.includes(input.replacement.displayName)))
    for (const person of input.participants) {
      assert.ok(result.reconciled.every(row => !row.includes(person.displayName)))
    }
  }
  assert.ok(result.attempts.length >= 2)
  for (const sent of result.attempts) {
    assert.equal(sent.action, "evict")
    assert.equal(sent.project, input.report.project)
    assert.equal(sent.workflow, 0)
  }
  assert.equal(result.after.length, 0)
})
