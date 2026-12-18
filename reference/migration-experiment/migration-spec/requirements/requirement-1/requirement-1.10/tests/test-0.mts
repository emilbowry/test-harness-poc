import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { choices } from "../../../../support/contracts/session.mts"
import { selections } from "../../../../support/fixtures/session.mts"

export default defineTest(choices, selections, ({ input }, choices) => {
  const expected = new Set(input.stages.map(stage => ({ project: input.project, stage })))
  assert.deepEqual(new Set(choices.map(choice => choice.offered)), expected)
  assert.equal(choices.length, expected.size)
  assert.equal(new Set(choices.map(choice => choice.label)).size, expected.size)
  for (const choice of choices) assert.deepEqual(choice.opened, choice.offered)
})
