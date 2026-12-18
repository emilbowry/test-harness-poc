import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { work } from "../../../../../support/contracts/work.mts"
import { roleHistories } from "../../../../../support/fixtures/work.mts"

export default defineTest(work, () => roleHistories(true), (_, records) => {
  const [first, replay] = records
  assert.ok(first?.storedWitness)
  assert.equal(replay?.storedWitness, first.storedWitness)
})
