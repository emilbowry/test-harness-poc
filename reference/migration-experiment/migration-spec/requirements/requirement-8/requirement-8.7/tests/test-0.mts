import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { partial } from "../../../../support/contracts/archiveweb.mts"
import { interruptedBatches } from "../../../../support/fixtures/archiveweb.mts"

export default defineTest(partial, interruptedBatches, ({ input }, batch) => {
  const cycles = input.report.cycles
  const failure = cycles[input.unavailable]!
  assert.equal(batch.available.length, cycles.length - 1)
  assert.deepEqual(new Set(batch.retried), new Set([failure.completed]))
  assert.equal(batch.completed.length, cycles.length)
  for (const cycle of cycles) {
    const identifiesCycle = (pdf: string) => cycle.findings.every(finding => pdf.includes(finding.note))
    assert.equal(batch.available.filter(identifiesCycle).length, cycle === failure ? 0 : 1)
    assert.equal(batch.completed.filter(identifiesCycle).length, 1)
  }
})
