import assert from "node:assert/strict"
import type { Alarm, ObservationPlan } from "../contracts/infra.mts"
import { observedRoutes } from "../fixtures/infra.mts"
import { Blocked } from "../interfaces.mts"

export function serviceRoutes(plan: ObservationPlan, stage: string) {
  return observedRoutes.map(([method, resource]) => {
    const route = plan.routes.find(r => r.stage === stage && r.resource === resource && r.method === method)
    assert.ok(route, "No " + method + " " + resource + " at " + stage)
    return route
  })
}

export function observationService(plan: ObservationPlan, stage: string) {
  const routes = serviceRoutes(plan, stage)
  const service = plan.services.find(s => s.service === routes[0]?.service)
  assert.ok(service, "No observation service behind the API")
  assert.ok(routes.every(r => r.service === service.service), "Routes target different services")
  return service
}

export function activityAlarms(plan: ObservationPlan, stage: string) {
  const service = observationService(plan, stage)
  const alarms = plan.alarms.filter(a => a.actions.some(action => action.service === service.service))
  const wake = alarms.find(a => a.comparison.startsWith("Greater"))
  const idle = alarms.find(a => a.comparison.startsWith("Less"))
  assert.ok(wake, "No wake alarm for the observation service")
  assert.ok(idle, "No idle alarm for the observation service")
  return { wake, idle }
}

// Interpret the supported Count arithmetic as a multiset of terms. Identifiers,
// formatting, grouping and the order of the summands are implementation choices.
export function requestTerms(alarm: Alarm) {
  const ids = alarm.metrics.map(m => m.id)
  const expressions = new Map(alarm.expressions.map(e => [e.id, e.formula]))
  const outputs = [...alarm.expressions, ...alarm.metrics].filter(q => q.returned)
  assert.equal(outputs.length, 1, "An alarm must evaluate a single result")
  function terms(source: string, seen: string[]): string[] {
    const s = source.replace(/\s+/g, "")
    let depth = 0
    for (let i = 0; i < s.length; i++) {
      if (s[i] === "(" || s[i] === "[") depth++
      if (s[i] === ")" || s[i] === "]") depth--
      if (depth === 0 && (s[i] === "+" || s[i] === ",")) {
        return [...terms(s.slice(0, i), seen), ...terms(s.slice(i + 1), seen)]
      }
    }
    if (expressions.has(s)) {
      assert.ok(!seen.includes(s), "Cyclic metric query")
      return terms(expressions.get(s)!, [...seen, s])
    }
    if (ids.includes(s)) return [s]
    if (s === "METRICS()") return ids
    const group = /^(?:SUM)?\((.*)\)$/.exec(s) ?? /^\[(.*)\]$/.exec(s) ?? /^FILL\((.+),0(?:\.0+)?\)$/.exec(s)
    if (group) return terms(group[1]!, seen)
    if (/^\w+$/.test(s)) assert.fail("Unexpected metric term " + s)
    throw new Blocked("Unsupported CloudWatch expression " + source)
  }
  return terms(outputs[0]!.id, [])
}
