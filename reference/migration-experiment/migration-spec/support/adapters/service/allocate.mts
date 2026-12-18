import { z } from "zod"
import { capacity } from "../../contracts/directory.mts"
import type { Grant } from "../../contracts/memberships.mts"
import { defineAdapter } from "../../adapter.mts"
import { answer, Blocked, Failure, pending } from "../../interfaces.mts"
import { directory, event, profile, response } from "./directory.mts"

const mutation = z.array(z.object({
  Put: z.object({ Item: z.object({
    roles: z.array(z.string()).optional(), roleIndex: z.int().optional(), accountSubject: z.string().optional(), projectId: z.string().optional(),
  }) }).optional(),
  Update: z.object({ ConditionExpression: z.string().optional(), Key: z.object({ subject: z.string().optional() }) }).optional(),
}))

export default defineAdapter(capacity, async (input, load) => {
  const { project, applicant, stage, cap, occupied, pageSize } = input
  const email = applicant + "@example.test"
  const person = profile(applicant, email)
  const publicationId = "a".repeat(64)
  const objects = new Map<string, object>([
    ["configuration/current.json", { publicationId }],
    ["configuration-publications/" + publicationId + "/project-accounts.json", {
      [project]: { roles: [{ roleIndex: stage, labels: ["Entry"] }], workerAccountCaps: [[String(stage), cap]] },
    }],
  ])
  const prefix = "__worker-role-slot:" + stage + ":"
  const holders = occupied.map(slot => ({ projectId: project, subject: prefix + slot, holder: "occupant-" + slot }))
  const conflicts = new Set<Error>()
  let submissions = 0
  let written = false
  const slots: number[] = []
  const grants: Grant[] = []
  const format = load.accountFormat()
  directory(input, format, (service, request) => {
    if (service === "S3") {
      if (typeof request.Prefix === "string") {
        return { Contents: [...objects.keys()].filter(key => key.startsWith(String(request.Prefix))).map(Key => ({ Key })) }
      }
      const value = objects.get(String(request.Key))
      if (!value) throw new Blocked("No fixture object " + request.Key)
      return { Body: { async transformToByteArray() { return new TextEncoder().encode(JSON.stringify(value)) } } }
    }
    if (service === "Cognito") {
      if (typeof request.Filter === "string") return { Users: [{ Username: person.Username, Attributes: person.UserAttributes }] }
      if (request.Username === email && request.UserAttributes) return { User: { Username: person.Username, Attributes: person.UserAttributes } }
      if (request.Username === email || request.Username === person.Username) return person
      return
    }
    if (request.TransactItems) {
      submissions++
      const operations = answer(mutation, request.TransactItems, "Membership transaction")
      const conflict = operations.findIndex(({ Update }) =>
        Update?.ConditionExpression?.includes("attribute_not_exists(#holder)") &&
        holders.some(h => h.subject === Update.Key.subject))
      if (conflict !== -1) {
        const rejected = Object.assign(new Error("Seat already occupied"), { name: "TransactionCanceledException",
          CancellationReasons: operations.map((_, i) => ({ Code: i === conflict ? "ConditionalCheckFailed" : "None" })) })
        conflicts.add(rejected)
        throw rejected
      }
      written = true
      for (const entry of operations) {
        const grant = entry.Put?.Item
        if (grant?.accountSubject && grant.projectId) {
          const roles = grant.roles ?? (grant.roleIndex !== undefined ? ["worker:" + grant.roleIndex] : [])
          grants.push({ tenant: grant.projectId, subject: grant.accountSubject, roles })
        }
        const key = entry.Update?.Key.subject
        if (key?.startsWith(prefix)) slots.push(Number(key.slice(prefix.length)))
      }
      return {}
    }
    if (request.KeyConditionExpression) {
      const values = answer(z.record(z.string(), z.unknown()), request.ExpressionAttributeValues, "Seat query")
      if (!values[":slotPrefix"]) return
      const filtered = holders.filter(h => h.projectId === values[":projectId"] &&
        h.subject.startsWith(String(values[":slotPrefix"])))
      const cursor = answer(z.object({ subject: z.string() }).optional(), request.ExclusiveStartKey, "Seat page cursor")
      const start = cursor ? filtered.findIndex(h => h.subject === cursor.subject) + 1 : 0
      if (cursor && start === 0) throw new Blocked("Unknown page cursor")
      const items = filtered.slice(start, start + pageSize)
      const last = items.at(-1)
      return { Items: items, LastEvaluatedKey: last && start + items.length < filtered.length
        ? { projectId: project, subject: last.subject } : undefined }
    }
    return
  })
  const request = event(input.account.subject, "/tenants/" + project + "/memberships", { tenant: project },
    ["administrator"], format === "single-role" ? { email, kind: "worker", roleIndex: stage } : { email, roles: ["worker:" + stage] })
  const reply = await pending(load().fn("handle")(request), "Invite member").catch((cause: unknown) => {
    if (cause instanceof Error && conflicts.has(cause)) {
      throw new Failure("The service propagated the occupied-seat rejection without an HTTP response", { cause })
    }
    throw cause
  })
  const result = answer(response, reply, "Allocation response")
  return { status: result.statusCode, noStore: new Headers(result.headers).get("cache-control")?.includes("no-store") ?? false,
    slots, grants, written, submissions }
})
