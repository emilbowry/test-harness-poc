import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { pdf } from "../../../../support/contracts/summaryweb.mts"
import { longReports } from "../../../../support/fixtures/summaryweb.mts"

export default defineTest(pdf, longReports, ({ projectLabel }, document) => {
  assert.equal(document.dashboardOpened, false)
  assert.ok(document.summaryTitle)
  assert.ok(document.pages.some(page => page.content.includes(projectLabel)))
  assert.ok(document.pages.length > 1)
  for (const [i, page] of document.pages.entries()) {
    assert.equal(page.page, i + 1)
    assert.equal(page.total, document.pages.length)
    assert.ok(page.content.trim().length > 0)
  }
})
