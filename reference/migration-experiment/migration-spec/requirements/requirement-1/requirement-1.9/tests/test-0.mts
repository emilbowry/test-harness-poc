import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { work } from "../../../../support/contracts/work.mts"
import { authorship } from "../../../../support/fixtures/work.mts"

export default defineTest(work, authorship, ({ input }, results) => {
  const submission = input.actions[0]!
  const result = results[0]!
  if (submission.author !== input.account.subject) {
    assert.equal(result.writes.length, 0)
    assert.equal(result.storedWitness, null)
  } else {
    assert.ok(result.writes.some(d => d.id === submission.datum && d.author === input.account.subject))
  }
})
