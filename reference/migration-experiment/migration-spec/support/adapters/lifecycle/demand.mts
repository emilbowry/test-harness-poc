import { createRequire } from "node:module"
import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import { demand } from "../../contracts/lifecycle.mts"
import { answer, Blocked, callable, field, pending, record } from "../../interfaces.mts"

const state = z.object({ generation: z.string(), phase: z.string(), demand: z.boolean(), writers: z.number() }).passthrough()
const transition = z.object({ state }).optional()
const sdk = record(createRequire(import.meta.url)("@aws-sdk/client-elasticache"), "ElastiCache client")
export default defineAdapter(demand, async ({ generation, samples, fault }, load) => {
  const ops = load()
  let row: z.infer<typeof state> = { generation, phase: "absent", demand: true, writers: 0 }
  const store = {
    current: async () => structuredClone(row),
    change: async (apply: unknown) => {
      const result = answer(transition, callable(apply, "Lifecycle transition")(structuredClone(row)), "Cache update")
      if (result) row = result.state
      return result?.state
    },
  }
  let now = 1500
  let failed = false
  const results = []
  for (const [index, sample] of samples.entries()) {
    const operations: string[] = []
    const cache = ops.fn("cache")({
      async send(command: object) {
        switch (command.constructor.name) {
          case "DescribeServerlessCachesCommand":
            operations.push("observe")
            return { ServerlessCaches: sample.state === "absent" ? [] :
              [{ Status: sample.state, Description: sample.generation, ServerlessCacheName: "private", CreateTime: new Date(0) }] }
          case "CreateServerlessCacheCommand": {
            operations.push("create")
            if (failed || fault === "none") return {}
            failed = true
            const serviceError = field(sdk, "ElastiCacheServiceException")
            if (typeof serviceError !== "function") throw new Blocked("Missing ElastiCache exception type")
            throw Reflect.construct(serviceError, [{ name: fault === "conflict" ? "ServerlessCacheAlreadyExistsFault" : "AccessDeniedException",
              $fault: "client", $metadata: { attempts: 1, httpStatusCode: 400 }, message: "Simulated create rejection" }])
          }
          default: throw new Blocked("Unexpected cache service operation " + command.constructor.name)
        }
      },
    }, { name: "private", subnets: ["subnet"], securityGroup: "private" }, () => now)
    const handle = callable(ops.fn("stream")(store, cache, { keepWarm: false, retirementEnabled: true }, () => now), "Lifecycle handler")
    await pending(handle({ Records: [{ dynamodb: { SequenceNumber: String(index + 1),
      NewImage: { id: { S: "cache" }, signal: { S: generation } } } }] }), "Lifecycle signal")
    results.push({ pending: row.demand, admitted: row.phase === "open", operations })
    now += 1000
  }
  return results
})
