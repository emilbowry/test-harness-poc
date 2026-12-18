import { createRequire } from "node:module"
import { z } from "zod"
import { answer, Blocked, field, record } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import { repeat, type Cycle, type Setup } from "../../contracts/review.mts"
import { event } from "../service/directory.mts"
import { route } from "../service/route.mts"
import { store } from "./archive.mts"

const sdk: unknown = createRequire(import.meta.url)("@aws-sdk/client-dynamodb")
const condition = field(record(sdk, "DynamoDB"), "ConditionalCheckFailedException")
const key = z.object({ projectId: z.string(), reviewKey: z.string() })
const entry = key.extend({ summary: z.object({ version: z.number() }).passthrough().optional() }).passthrough()
function database() {
  const rows = new Map<string, z.infer<typeof entry>>()
  const id = (value: z.infer<typeof key>) => JSON.stringify([value.projectId, value.reviewKey])
  return { async send(command: unknown) {
    const { input } = answer(z.object({ input: z.record(z.string(), z.unknown()) }), command, "Review storage")
    if (input.Key) return { Item: rows.get(id(answer(key, input.Key, "Review read"))) }
    const values = answer(z.record(z.string(), z.unknown()), input.ExpressionAttributeValues ?? {}, "Review query")
    if (input.KeyConditionExpression) {
      const prefix = answer(z.string(), values[":prefix"], "Comment key")
      return { Items: [...rows.values()].filter(row => row.projectId === values[":project"] && row.reviewKey.startsWith(prefix)) }
    }
    const value = answer(entry, input.Item, "Review write")
    const previous = rows.get(id(value))
    const guard = input.ConditionExpression
    if (guard !== undefined && guard !== "attribute_not_exists(reviewKey)" && guard !== "summary.#version = :version") {
      throw new Blocked("Unsupported DynamoDB condition " + String(guard))
    }
    if ((guard === "attribute_not_exists(reviewKey)" && previous) ||
        (guard === "summary.#version = :version" && previous?.summary?.version !== values[":version"])) {
      if (typeof condition !== "function") throw new Blocked("Missing conditional-write exception")
      throw Reflect.construct(condition, [{ $metadata: {}, message: "Condition failed" }])
    }
    rows.set(id(value), value)
    return {}
  } }
}

export function review(load: Operations, input: Setup) {
  const archive = store(load)
  const ops = load()
  const db = database()
  const send = route(ops.fn("gateway"), ops.fn("handler")({
    authorizeAdministrative: async () => {}, archive: archive.port, reviews: ops.fn("reviews")(db, "reviews", () => input.now),
  }))
  function request(cycle: Cycle, who: string, verb: string, data?: object) {
    const path = "/projects/" + cycle.project + "/archives/" + cycle.workflow + "/review"
    const params = { pid: cycle.project, workflowId: cycle.workflow }
    return send({ ...event(who, path, params, ["administrator"],
      data && { ...data, completedAt: cycle.completedAt }, verb),
      ...!data && { queryStringParameters: { completedAt: cycle.completedAt } } })
  }
  return {
    archive,
    async read(cycle: Cycle, who = input.reviewers[0]) {
      const result = await request(cycle, who, "GET")
      return answer(repeat.output.shape.before, result.body, "Read review " + result.code)
    },
    write: (cycle: Cycle, who: string, status: string, expectedVersion?: number) =>
      request(cycle, who, "PUT", { status, expectedVersion }),
    pin: (pin: object, text: string) => request(input.past, input.reviewers[0], "POST", { text, pin, requestId: "qa-1" }),
  }
}
