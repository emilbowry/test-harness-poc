import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { work } from "../../../../support/contracts/work.mts"
import { roleHistories } from "../../../../support/fixtures/work.mts"

export default defineTest(work, () => roleHistories(false), ({ input }, records) => {
  for (const [i, submission] of input.actions.entries()) {
    const witness = records[i]!.identity
    assert.ok(witness)
    assert.equal(witness.email, input.account.email)
    assert.equal(witness.role, submission.selected[0])
  }
  assert.equal(new Set(records.map(record => record.storedWitness)).size, input.actions.length)
})
