import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { pin } from "../../../../support/contracts/placement.mts"
import { filteredPins } from "../../../../support/fixtures/placement.mts"

export default defineTest(pin, filteredPins, ({ input }, observed) => {
  assert.ok(observed.initialRows.includes(input.selected))
  assert.ok(!observed.filteredRows.includes(input.selected))
  assert.ok(observed.filteredRows.includes(input.visible))
  assert.ok(observed.pins.includes(input.selected))
  assert.equal(observed.editor, input.selected)
})
