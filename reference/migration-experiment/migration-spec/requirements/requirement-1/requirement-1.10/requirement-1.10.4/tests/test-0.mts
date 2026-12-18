import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { byline } from "../../../../../support/contracts/session.mts"
import { contributors } from "../../../../../support/fixtures/session.mts"

export default defineTest(byline, contributors, ({ input }, visible) => {
  const label = input.directory[input.author]
  assert.ok(label)
  assert.ok(visible.includes(label))
  assert.ok(!visible.includes(input.author))
})
