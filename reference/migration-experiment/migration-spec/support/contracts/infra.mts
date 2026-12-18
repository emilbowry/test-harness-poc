import { z } from "zod"

const deployment = z.object({
  stage: z.string(), minimum: z.union([z.literal(0), z.literal(1)]).nullable(), keepWarm: z.boolean().nullable(),
})
export type Deployment = z.infer<typeof deployment>

export const lifecyclePlan = {
  name: "cache control plan",
  input: deployment.extend({
    changes: z.array(z.object({ id: z.string(), signal: z.string().nullable(), deleted: z.boolean() })),
  }),
  output: z.object({
    endpoints: z.array(z.string()),
    workers: z.array(z.object({
      privateNetworks: z.array(z.string()), reservedConcurrency: z.number().nullable(),
      keepWarm: z.string().nullable(),
      streams: z.array(z.object({
        enabled: z.boolean(), billing: z.string().nullable(), image: z.string().nullable(),
        delivered: z.array(z.boolean()),
      })),
    })),
  }),
}

const route = z.object({
  api: z.string(), stage: z.string(), method: z.string(), resource: z.string(),
  detailed: z.boolean(), link: z.string().nullable(), service: z.string().nullable(),
})
const count = z.object({
  id: z.string(), namespace: z.string(), metric: z.string(), statistic: z.string(),
  dimensions: z.record(z.string(), z.string()), seconds: z.number(), returned: z.boolean(),
})
const alarm = z.object({
  metrics: z.array(count),
  expressions: z.array(z.object({ id: z.string(), formula: z.string(), returned: z.boolean() })),
  comparison: z.string(), threshold: z.number().nullable(), periods: z.number(),
  required: z.number(), missing: z.string(), active: z.boolean(),
  actions: z.array(z.object({
    service: z.string().nullable(), adjustment: z.string().nullable(),
    steps: z.array(z.object({ lower: z.number().nullable(), upper: z.number().nullable(), capacity: z.number() })),
  })),
})
export type Alarm = z.infer<typeof alarm>
export const observationPlan = {
  name: "observation service plan", input: deployment,
  output: z.object({
    routes: z.array(route), alarms: z.array(alarm),
    services: z.array(z.object({
      service: z.string(), desired: z.number().nullable(), minimum: z.number().nullable(),
      maximum: z.number().nullable(),
    })),
  }),
}
export type ObservationPlan = z.infer<typeof observationPlan.output>
