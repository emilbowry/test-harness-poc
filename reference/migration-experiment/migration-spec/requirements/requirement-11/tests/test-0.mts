import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { history } from "../../../support/contracts/dashboardweb.mts"
import { evidenceHistories } from "../../../support/fixtures/dashboardweb.mts"

export default defineTest(history, evidenceHistories, ({ input }, result) => {
  const { cycles } = input.report
  const selected = cycles[input.selected]!
  const earlier = cycles.filter(cycle => cycle.completed && cycle.completed < selected.completed! &&
    cycle.branch === selected.branch && cycle.asset === selected.asset && cycle.view === selected.view &&
    cycle.findings.some(finding => finding.id === selected.findings[0]!.id))
  const prior = new Set(earlier.map(cycle => cycle.completed))
  assert.equal(result.count, prior.size)
  const latest = earlier.toSorted((a, b) => Date.parse(b.completed!) - Date.parse(a.completed!))[0]!
  const link = result.links.find(item => item.cycleIndex === cycles.indexOf(latest))
  assert.ok(link)
  assert.equal(link.completed, latest.completed)
  for (const digest of latest.findings[0]!.photos) assert.ok(link.photos.includes(digest))
})
