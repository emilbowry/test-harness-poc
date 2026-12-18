import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { exact } from "../../../../support/contracts/archiveweb.mts"
import { exportsByCycle } from "../../../../support/fixtures/archiveweb.mts"

export default defineTest(exact, exportsByCycle, ({ input }, result) => {
  const selected = input.report.cycles[input.selected]!
  assert.ok(result.requests.length > 0)
  assert.deepEqual(new Set(result.requests), new Set([selected.completed]))
  if (input.substitute !== null) {
    assert.equal(result.text, null)
  } else {
    assert.ok(result.text)
    for (const cycle of input.report.cycles) {
      for (const finding of cycle.findings) {
        assert.equal(result.text.includes(finding.note), cycle.completed === selected.completed)
      }
    }
  }
})
