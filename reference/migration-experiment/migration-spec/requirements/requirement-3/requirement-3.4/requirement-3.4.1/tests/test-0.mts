import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { refresh } from "../../../../../support/contracts/templates.mts"
import { retries } from "../../../../../support/fixtures/templates.mts"

export default defineTest(refresh, retries, ({ input }, observed) => {
  assert.ok(observed.refreshes > 0)
  assert.ok(observed.canRetry)
  assert.deepEqual(new Set(observed.retained), new Set(input.references.map(item => item.baseline)))
  const attempted = observed.calls[0]
  assert.ok(attempted)
  if (input.changeInspection) {
    assert.equal(observed.nextVehicle, input.sibling)
    assert.ok(observed.nextDraft.every(value => !observed.retained.includes(value)))
  } else {
    assert.ok(observed.calls.length > 1)
    const retried = observed.calls.at(-1)!
    assert.deepEqual(retried.path, attempted.path)
    assert.deepEqual(retried.views, attempted.views)
    assert.deepEqual(new Set(retried.items), new Set(attempted.items))
    assert.deepEqual(observed.receipt, input.receipt)
  }
})
