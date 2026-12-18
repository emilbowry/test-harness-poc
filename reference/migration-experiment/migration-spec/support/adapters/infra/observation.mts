import { z } from "zod"
import { observationPlan, type Alarm } from "../../contracts/infra.mts"
import { answer } from "../../interfaces.mts"
import { defineAdapter } from "../../adapter.mts"
import { preview, type Resource } from "./program.mts"

type All = (kind: string) => Resource[]
const text = (x: unknown) => answer(z.string(), x, "plan property")
const number = (x: unknown) => answer(z.number().nullish(), x, "plan quantity") ?? null
const fields = (x: unknown) => answer(z.record(z.string(), z.unknown()), x, "plan object")
const rows = (x: unknown) => answer(z.array(z.record(z.string(), z.unknown())), x ?? [], "plan list")
const names = (x: unknown) => answer(z.array(z.string()), x ?? [], "references")
const property = (x: unknown, name: string) => x == null ? undefined : fields(x)[name]

function desiredCount(inputs: Record<string, unknown>) {
  return inputs.serviceNamespace === "ecs" && inputs.scalableDimension === "ecs:service:DesiredCount"
    ? text(inputs.resourceId) : null
}

function projectAlarm(all: All, alarm: Resource): Alarm {
  const a = alarm.inputs
  const queries = rows(a.metricQueries)
  const metrics = queries.filter(q => q.metric).map(q => {
    const m = fields(q.metric)
    return { id: text(q.id), namespace: text(m.namespace), metric: text(m.metricName), statistic: text(m.stat),
      dimensions: answer(z.record(z.string(), z.string()), m.dimensions ?? {}, "metric dimensions"),
      seconds: answer(z.number(), m.period, "sampling period"), returned: q.returnData !== false }
  })
  const expressions = queries.filter(q => q.expression).map(q => ({
    id: text(q.id), formula: text(q.expression), returned: q.returnData !== false,
  }))
  const actions = names(a.alarmActions).map(arn => {
    const policy = all("aws:appautoscaling/policy:Policy").find(p => p.arn === arn)?.inputs
    const config = fields(policy?.stepScalingPolicyConfiguration ?? {})
    const limit = (bound: unknown) => bound == null ? null : answer(z.coerce.number(), bound, "interval bound")
    return { service: policy ? desiredCount(policy) : null,
      adjustment: config.adjustmentType == null ? null : text(config.adjustmentType),
      steps: rows(config.stepAdjustments).map(step => ({
        lower: limit(step.metricIntervalLowerBound), upper: limit(step.metricIntervalUpperBound),
        capacity: answer(z.number(), step.scalingAdjustment, "scaling adjustment"),
      })) }
  })
  const periods = answer(z.number(), a.evaluationPeriods, "evaluation periods")
  return { metrics, expressions, actions, periods, required: number(a.datapointsToAlarm) ?? periods,
    missing: text(a.treatMissingData ?? "missing"), active: a.actionsEnabled !== false,
    comparison: text(a.comparisonOperator), threshold: number(a.threshold) }
}

function serviceId(all: All, service: Resource) {
  const cluster = all("aws:ecs/cluster:Cluster").find(c => c.arn === service.inputs.cluster)
  if (!cluster) return null
  return "service/" + text(cluster.inputs.name) + "/" + text(service.inputs.name)
}

// Follow the VPC integration, listener rule and target group to the actual
// service. A metric or a scaling policy cannot establish this relationship.
function destination(all: All, integration: Record<string, unknown>, resource: string, method: string) {
  const link = all("aws:apigatewayv2/vpcLink:VpcLink").find(l => integration.connectionId === l.name)
  if (integration.connectionType !== "VPC_LINK" || !link || integration.httpMethod !== method) {
    return { link: null, service: null }
  }
  const listeners = all("aws:lb/listener:Listener")
    .filter(l => l.inputs.loadBalancerArn === integration.integrationTarget).map(l => l.arn)
  const rules = all("aws:lb/listenerRule:ListenerRule").filter(({ inputs }) =>
    listeners.includes(text(inputs.listenerArn)) && rows(inputs.conditions).some(c =>
      names(property(c.pathPattern, "values")).includes(resource.replace(/\{[^}]+\}/g, "*"))))
  const targets = rules.flatMap(rule => rows(rule.inputs.actions)
    .filter(a => a.type === "forward").map(a => a.targetGroupArn))
  const match = all("aws:ecs/service:Service").find(s =>
    rows(s.inputs.loadBalancers).some(l => targets.includes(l.targetGroupArn)))
  return { link: link.name, service: match ? serviceId(all, match) : null }
}

function routes(all: All, api: Resource) {
  const document: unknown = JSON.parse(text(api.inputs.body))
  return all("aws:apigateway/stage:Stage").filter(s => s.inputs.restApi === api.name).flatMap(s => {
    const stage = text(s.inputs.stageName)
    const settings = all("aws:apigateway/methodSettings:MethodSettings")
      .filter(m => m.inputs.restApi === api.name && m.inputs.stageName === stage)
    return Object.entries(fields(property(document, "paths"))).flatMap(([resource, operations]) =>
      Object.entries(fields(operations)).filter(([key]) => /^(get|put|post|patch|delete)$/i.test(key)).map(([verb, op]) => {
        const method = verb.toUpperCase()
        const integration = fields(property(op, "x-amazon-apigateway-integration") ?? {})
        const specific = resource.slice(1).replaceAll("/", "~1") + "/" + method
        const pick = (path: string) => settings.find(m => m.inputs.methodPath === path)
        const metric = pick(specific) ?? pick("*/*")
        const detailed = property(metric?.inputs.settings, "metricsEnabled") === true
        return { api: text(api.inputs.name), stage, resource, method, detailed,
          ...destination(all, integration, resource, method) }
      }))
  })
}

export default defineAdapter(observationPlan, (input, load) => {
  const { all } = preview(input, load())
  const services = all("aws:ecs/service:Service").flatMap(s => {
    const service = serviceId(all, s)
    if (!service) return []
    const target = all("aws:appautoscaling/target:Target").find(t => desiredCount(t.inputs) === service)
    return [{ service, desired: number(s.inputs.desiredCount), minimum: number(target?.inputs.minCapacity),
      maximum: number(target?.inputs.maxCapacity) }]
  })
  return { routes: all("aws:apigateway/restApi:RestApi").flatMap(api => routes(all, api)), services,
    alarms: all("aws:cloudwatch/metricAlarm:MetricAlarm").map(a => projectAlarm(all, a)) }
})
