import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { noWorker } from "../../../../support/contracts/session.mts"
import { unsupported } from "../../../../support/fixtures/session.mts"

export default defineTest(noWorker, unsupported, (_, result) => {
  const administrator = result.administrator?.trim()
  const unassigned = result.unassigned?.trim()
  assert.ok(administrator)
  assert.ok(unassigned)
  assert.notEqual(administrator, unassigned)
})
