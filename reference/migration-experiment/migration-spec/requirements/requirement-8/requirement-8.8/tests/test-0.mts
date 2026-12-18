import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { pdf } from "../../../../support/contracts/archiveweb.mts"
import { printouts } from "../../../../support/fixtures/archiveweb.mts"

export default defineTest(pdf, printouts, ({ input }, document) => {
  const inspection = input.report.cycles[input.selected]!
  assert.ok(document.includes(inspection.asset))
  for (const finding of inspection.findings) assert.ok(document.includes(finding.note))
})
