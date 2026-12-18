import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { recovery } from "../../../../../support/contracts/session.mts"
import { codes } from "../../../../../support/fixtures/session.mts"

export default defineTest(recovery, codes, ({ input }, sent) => {
  assert.ok(sent.requests.includes(input.identifier))
  assert.ok(sent.completed)
  assert.ok(sent.attempts.length > 0)
  for (const attempt of sent.attempts) assert.equal(attempt.identifier, input.identifier)
  assert.deepEqual(sent.attempts.at(-1), {
    identifier: input.identifier, code: input.code, password: input.replacement,
  })
})
