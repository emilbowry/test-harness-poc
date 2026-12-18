import assert from "node:assert/strict"
import { lifecyclePlan } from "../../../../../support/contracts/infra.mts"
import { lifecyclePlans } from "../../../../../support/fixtures/infra.mts"
import { defineTest } from "../../../../../support/specification.mts"

export default defineTest(lifecyclePlan, lifecyclePlans, ({ input }, plan) => {
  const streams = plan.workers.flatMap(worker => worker.streams).filter(stream => stream.enabled)
  assert.ok(streams.length, "No active lifecycle signal stream")
  for (const stream of streams) {
    assert.equal(stream.billing, "PAY_PER_REQUEST")
    assert.ok(stream.image === "NEW_IMAGE" || stream.image === "NEW_AND_OLD_IMAGES")
  }
  for (const [i, change] of input.changes.entries()) {
    const signalled = !change.deleted && change.id === "cache" && change.signal !== null
    assert.equal(streams.some(stream => stream.delivered[i]), signalled)
  }
})
