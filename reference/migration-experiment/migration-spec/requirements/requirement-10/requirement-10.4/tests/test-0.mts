import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { details } from "../../../../support/contracts/dashboardweb.mts"
import { activePanels } from "../../../../support/fixtures/dashboardweb.mts"

export default defineTest(details, activePanels, ({ input }, detail) => {
  for (const finding of input.report.cycles[0]!.findings) {
    assert.ok(detail.before.some(entry => entry.includes(finding.note)), finding.note)
  }
  for (const member of input.participants) {
    assert.ok(detail.participants.some(row => row.includes(member.displayName) || row.includes(member.email)))
  }
  assert.equal(detail.after.length, 0)
  assert.equal(detail.remaining.length, 0)
  assert.equal(detail.canManage, false)
})
