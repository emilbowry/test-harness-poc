import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { currentWork, pdfContributions } from "../../../support/assertions/currentWork.mts"
import { sharedReport } from "../../../support/contracts/androidExport.mts"
import { unfilteredExports } from "../../../support/fixtures/androidExport.mts"

export default defineTest(sharedReport, unfilteredExports, ({ input }, observed) => {
  currentWork(input, observed.surface)
  const { format } = input
  assert.equal(observed.result, "completed")
  assert.equal(observed.shareCalls.length, 1)
  const call = observed.shareCalls[0]!
  assert.equal(call.format, format)
  assert.equal(call.extension, format === "pdf" ? "pdf" : "xlsx")
  assert.equal(
    call.mimeType,
    format === "pdf"
      ? "application/pdf"
      : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  )
  assert.equal(call.fileExists, true)
  assert.ok(call.byteLength > 0)

  if (format === "pdf") {
    assert.ok(observed.pdf)
    assert.equal(observed.pdf.validHeader, true)
    pdfContributions(observed.pdf.text, observed.surface.snapshot.rows)
  } else {
    assert.ok(observed.workbook)
    for (const row of observed.surface.snapshot.rows) {
      assert.ok(observed.workbook.rows.some(cells => cells.item?.value === row.item &&
        cells.status?.value === row.status && cells.note?.value === row.note), "Missing exported row " + row.item)
    }
  }
})
