import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { phaseSheet } from "../../../../support/contracts/reportdata.mts"
import { namedStages } from "../../../../support/fixtures/reportdata.mts"

export default defineTest(phaseSheet, namedStages, ({ labels }, cells) => {
  for (const label of labels) {
    assert.ok(cells.some(cell => cell.includes(label)), "Phase label absent from worksheet: " + label)
  }
})
