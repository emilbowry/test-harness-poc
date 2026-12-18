import { dirname, resolve } from "node:path"
import { z } from "zod"
import { lifecyclePlan } from "../../contracts/infra.mts"
import { defineAdapter } from "../../adapter.mts"
import { answer, Blocked } from "../../interfaces.mts"
import { preview } from "./program.mts"

const lambda = z.object({
  environment: z.object({ variables: z.record(z.string(), z.string()) }).optional(),
  vpcConfig: z.object({ subnetIds: z.array(z.string()).optional() }).optional(),
  reservedConcurrentExecutions: z.number().optional(),
})
const mapping = z.object({
  enabled: z.boolean().optional(),
  filterCriteria: z.object({ filters: z.array(z.object({ pattern: z.string() })) }).optional(),
})

// Interpret the provider's string match and existence predicates. Unsupported
// event operators are an adapter limitation, never evidence of nonconformance.
function matches(pattern: unknown, event: unknown): boolean {
  if (Array.isArray(pattern)) return pattern.some(option => {
    if (typeof option !== "object" || option == null) return Object.is(event, option)
    if ("exists" in option) return (event !== undefined) === option.exists
    if ("prefix" in option && typeof option.prefix === "string") return typeof event === "string" && event.startsWith(option.prefix)
    throw new Blocked("Unsupported event filter operator " + Object.keys(option))
  })
  if (typeof pattern !== "object" || pattern == null) return false
  return Object.entries(pattern).every(([key, predicate]) => matches(predicate,
    event && typeof event === "object" ? Reflect.get(event, key) : undefined))
}

export default defineAdapter(lifecyclePlan, (input, load) => {
  const bindings = load()
  const { cwd, all } = preview(input, bindings)
  const code = bindings.location("worker", "resource")
  const artifact = resolve(dirname(code.source), code.symbol)
  const endpoints = all("aws:ec2/vpcEndpoint:VpcEndpoint").map(e =>
    answer(z.string(), e.inputs.serviceName, "endpoint service"))
  const workers = all("aws:lambda/function:Function").flatMap(resource => {
    const code = z.object({ path: z.string() }).safeParse(resource.inputs.code)
    if (!code.success || resolve(cwd, code.data.path) !== artifact) return []
    const fn = answer(lambda, resource.inputs, "Lifecycle worker")
    const variables = fn.environment?.variables
    const streams = all("aws:dynamodb/table:Table").flatMap(table => {
      if (table.inputs.name !== variables?.WORK_HOT_BUFFER_LIFECYCLE_TABLE) return []
      return all("aws:lambda/eventSourceMapping:EventSourceMapping")
        .filter(m => m.inputs.eventSourceArn === table.arn + "/stream" &&
          (m.inputs.functionName === resource.arn || m.inputs.functionName === resource.inputs.name))
        .map(m => {
          const trigger = answer(mapping, m.inputs, "stream mapping")
          const patterns: unknown[] = trigger.filterCriteria?.filters.map(f => JSON.parse(f.pattern)) ?? []
          const enabled = table.inputs.streamEnabled === true && trigger.enabled !== false
          return { enabled,
            billing: answer(z.string().nullish(), table.inputs.billingMode, "billing mode") ?? null,
            image: answer(z.string().nullish(), table.inputs.streamViewType, "change capture") ?? null,
            delivered: input.changes.map(change => {
              const image = { id: { S: change.id }, ...change.signal !== null && { signal: { S: change.signal } } }
              const event = { eventName: change.deleted ? "REMOVE" : "MODIFY",
                dynamodb: change.deleted ? { OldImage: image } : { NewImage: image } }
              return enabled && (!patterns.length || patterns.some(p => matches(p, event)))
            }) }
        })
    })
    return [{ privateNetworks: fn.vpcConfig?.subnetIds ?? [], reservedConcurrency: fn.reservedConcurrentExecutions ?? null,
      keepWarm: variables?.WORK_HOT_BUFFER_KEEP_WARM ?? null, streams }]
  })
  return { endpoints, workers }
})
