import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { androidExport } from "../../../../support/contracts/androidExport.mts"
import { pdfPhotographs } from "../../../../support/fixtures/androidExport.mts"

export default defineTest(androidExport, pdfPhotographs, ({ valid, expectedColours }, observed) => {
  if (valid) {
    assert.equal(observed.result, "completed")
    assert.ok(observed.pdf)
    assert.equal(observed.pdf.validHeader, true)
    const images = [...observed.pdf.imageColours]
    for (const expected of expectedColours) {
      // Allow colour rounding on a re-encoded image, but never reuse it for two inputs.
      const match = images.findIndex(rgb => rgb.every((value, i) => Math.abs(value - expected[i]!) <= 8))
      assert.ok(match >= 0, "Missing supplied photograph " + expected.join(", "))
      images.splice(match, 1)
    }
  } else {
    assert.equal(observed.result, "invalidPhoto")
    assert.equal(observed.pdf, undefined)
  }
})
