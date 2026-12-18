import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { workbook } from "../../../../support/contracts/summaryweb.mts"
import { spreadsheetLabels } from "../../../../support/fixtures/summaryweb.mts"

export default defineTest(workbook, spreadsheetLabels, ({ label }, book) => {
  assert.ok(book.analyses > 1)
  assert.ok(book.text.includes(label))
  assert.ok(!book.formulae.some(expression => expression === label || expression === label.replace(/^=/, "")))
})
