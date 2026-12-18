import assert from "node:assert/strict"
import { observationPlan } from "../../../../../support/contracts/infra.mts"
import { plans } from "../../../../../support/fixtures/infra.mts"
import { serviceRoutes, activityAlarms } from "../../../../../support/properties/observation.mts"
import { defineTest } from "../../../../../support/specification.mts"

export default defineTest(observationPlan, plans, ({ input }, plan) => {
  const routes = serviceRoutes(plan, input.stage)
  const { wake, idle } = activityAlarms(plan, input.stage)
  for (const route of routes) {
    assert.ok(route.link, "Missing VPC link")
    assert.ok(route.detailed, "Detailed metrics are disabled")
  }
  for (const alarm of [wake, idle]) {
    assert.equal(alarm.metrics.length, routes.length)
    for (const route of routes) {
      const metric = alarm.metrics.find(m => m.dimensions.Resource === route.resource && m.dimensions.Method === route.method)
      assert.ok(metric, "Missing metric for " + route.method + " " + route.resource)
      assert.equal(metric.namespace, "AWS/ApiGateway")
      assert.equal(metric.metric, "Count")
      assert.deepEqual(metric.dimensions, { ApiName: route.api, Stage: input.stage, Resource: route.resource, Method: route.method })
    }
  }
})
