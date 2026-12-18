import assert from "node:assert/strict"
import { lifecyclePlan } from "../../../../../support/contracts/infra.mts"
import { lifecyclePlans } from "../../../../../support/fixtures/infra.mts"
import { defineTest } from "../../../../../support/specification.mts"

export default defineTest(lifecyclePlan, lifecyclePlans, ({ input }, plan) => {
  assert.ok(plan.workers.length, "No lifecycle worker")
  for (const worker of plan.workers) assert.equal(worker.keepWarm, String(input.keepWarm ?? false))
})
