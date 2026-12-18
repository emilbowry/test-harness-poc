import assert from "node:assert/strict"
import { observationPlan } from "../../../../../support/contracts/infra.mts"
import { plans, observedRoutes } from "../../../../../support/fixtures/infra.mts"
import { activityAlarms, requestTerms, observationService } from "../../../../../support/properties/observation.mts"
import { defineTest } from "../../../../../support/specification.mts"

export default defineTest(observationPlan, plans, ({ input }, plan) => {
  const { wake, idle } = activityAlarms(plan, input.stage)
  const { service } = observationService(plan, input.stage)
  for (const alarm of [wake, idle]) {
    assert.ok(alarm.active, "Scaling actions disabled")
    assert.equal(alarm.required, 1)
    assert.equal(alarm.periods, 1)
    assert.equal(alarm.metrics.length, observedRoutes.length)
    assert.ok(alarm.metrics.every(m => m.statistic === "Sum"))
    assert.deepEqual(requestTerms(alarm).toSorted(), alarm.metrics.map(m => m.id).toSorted())
    const waking = alarm === wake
    // Count is integral. Both >0 and >=1 select exactly nonempty periods.
    const choices = waking ? ["GreaterThanThreshold", "GreaterThanOrEqualToThreshold"]
      : ["LessThanOrEqualToThreshold", "LessThanThreshold"]
    assert.ok(alarm.threshold !== null && choices[alarm.threshold] === alarm.comparison)
    assert.equal(alarm.missing, waking ? "notBreaching" : "breaching")
    const actions = alarm.actions.filter(action => action.service === service)
    assert.ok(actions.length)
    for (const action of actions) {
      assert.equal(action.adjustment, "ExactCapacity")
      assert.ok(action.steps.length)
      for (const step of action.steps) assert.equal(step.capacity, waking ? 1 : input.minimum ?? 0)
      assert.ok(action.steps.some(step => waking
        ? (step.lower ?? -Infinity) <= 1 - alarm.threshold! && step.upper === null
        : (step.lower ?? -Infinity) < -alarm.threshold! && (step.upper ?? Infinity) >= -alarm.threshold!))
    }
  }
})
