import assert from "node:assert/strict"
import { observationPlan } from "../../../../../support/contracts/infra.mts"
import { plans } from "../../../../../support/fixtures/infra.mts"
import { observationService } from "../../../../../support/properties/observation.mts"
import { defineTest } from "../../../../../support/specification.mts"

export default defineTest(observationPlan, plans, ({ input }, plan) => {
  const service = observationService(plan, input.stage)
  assert.equal(service.desired, input.minimum ?? 0)
  assert.equal(service.minimum, input.minimum ?? 0)
  assert.equal(service.maximum, 1)
})
