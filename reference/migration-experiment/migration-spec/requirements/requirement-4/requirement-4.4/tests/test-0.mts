import assert from "node:assert/strict"
import { observationPlan } from "../../../../support/contracts/infra.mts"
import { idlePlans } from "../../../../support/fixtures/infra.mts"
import { activityAlarms } from "../../../../support/properties/observation.mts"
import { defineTest } from "../../../../support/specification.mts"

export default defineTest(observationPlan, idlePlans, ({ input }, plan) => {
  const { wake, idle } = activityAlarms(plan, input.stage)
  for (const [alarm, seconds] of [[wake, 60], [idle, 600]] as const) {
    assert.ok(alarm.metrics.length, "No activity metrics")
    for (const metric of alarm.metrics) assert.equal(metric.seconds * alarm.periods, seconds)
  }
})
