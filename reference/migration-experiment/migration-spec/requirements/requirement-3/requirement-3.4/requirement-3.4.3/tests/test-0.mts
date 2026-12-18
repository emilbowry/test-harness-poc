import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { newDefect } from "../../../../../support/contracts/templates.mts"
import { observations } from "../../../../../support/fixtures/templates.mts"

export default defineTest(newDefect, observations, ({ input }, editor) => {
  const reference = input.references.find(item => item.id === input.selected)!
  assert.ok(editor.neededPoint)
  assert.equal(editor.text, reference.baseline)
  assert.equal(editor.target, reference.target)
  assert.deepEqual(editor.position, input.location)
})
