import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { latePin } from "../../../../../support/contracts/placement.mts"
import { interruptedPins } from "../../../../../support/fixtures/placement.mts"

export default defineTest(latePin, interruptedPins, ({ input }, observed) => {
  assert.ok(observed.initialRows.includes(input.selected))
  assert.ok(!observed.filteredRows.includes(input.selected))
  assert.ok(observed.filteredRows.includes(input.visible))
  assert.ok(observed.pins.includes(input.selected))
  assert.ok(observed.waiting)
  const selected = input.focus === "otherRow" ? input.visible : input.focus
  assert.equal(observed.initialFocus, selected)
  assert.equal(observed.finalFocus, selected)
  assert.equal(observed.editor, input.focus === "otherRow" ? input.visible : undefined)
})
