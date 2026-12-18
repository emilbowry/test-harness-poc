import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { androidExport } from "../../../../support/contracts/androidExport.mts"
import { workbookExports } from "../../../../support/fixtures/androidExport.mts"

export default defineTest(androidExport, workbookExports, ({ input, formulaTexts }, observed) => {
  assert.equal(observed.result, "completed")
  assert.ok(observed.workbook)
  assert.ok(observed.workbook.sheets.length >= 1)

  const rows = observed.workbook.rows
  assert.equal(rows.length, input.snapshot.rows.length)
  for (const expected of input.snapshot.rows) {
    const row = rows.find(row => row.item?.value === expected.item)
    assert.ok(row, "Missing spreadsheet item " + expected.item)
    for (const field of ["item", "phase", "status", "severity", "location", "author", "note"] as const) {
      assert.equal(row[field]?.value, expected[field], "Wrong " + field + " for " + expected.item)
      if (formulaTexts.includes(expected[field])) assert.equal(row[field]?.type, "text", "Unsafe " + field)
    }
    assert.ok(row.quantity && (row.quantity.type === "number" || row.quantity.type === "text"))
    assert.equal(Number(row.quantity.value), expected.quantity, "Wrong quantity for " + expected.item)
  }
})
