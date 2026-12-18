import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { androidExport } from "../../../../support/contracts/androidExport.mts"
import { pdfDocuments } from "../../../../support/fixtures/androidExport.mts"

import { pdfContributions, pdfFields } from "../../../../support/assertions/currentWork.mts"

export default defineTest(
  androidExport,
  pdfDocuments,
  ({ input, expectEmptyNotice, expectMultiplePages }, observed) => {
    assert.equal(observed.result, "completed")
    assert.ok(observed.pdf)
    assert.equal(observed.pdf.validHeader, true)
    assert.ok(observed.pdf.pageCount >= 1)

    const { snapshot } = input
    const { text } = observed.pdf
    assert.ok(text.includes(snapshot.title), "PDF missing workflow title")
    assert.ok(text.includes(snapshot.subtitle), "PDF missing workflow subtitle")
    assert.ok(text.includes(snapshot.phase), "PDF missing current phase")
    const count = String(snapshot.rows.length)
    const label = "(?:contributions?|entries|items?|records?)"
    assert.match(text, new RegExp("\\b" + count + " " + label + "\\b|" +
      label + "(?: count)?\\s*[:(]?\\s*" + count + "\\b", "i"), "Wrong contribution count")
    if (expectEmptyNotice) {
      assert.match(text, /\b(no |nothing |empty|none|zero (?:items|contributions)|0 (?:entries|items|contributions))\b/i)
    }
    for (const { row, body } of pdfContributions(text, snapshot.rows)) pdfFields(row, body)

    if (expectMultiplePages) {
      assert.ok(observed.pdf.pageCount > 1, "Long contribution list must paginate across multiple pages")
      assert.ok(observed.pdf.pages.filter(page =>
        snapshot.rows.some(row => page.includes(row.item))).length > 1, "Contributions must span pages")
    }
  },
)
