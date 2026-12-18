import { createRequire } from "node:module"
import { z } from "zod"
import type { DeliveryInput, Recipient } from "../../contracts/delivery.mts"
import { answer, Blocked, field, record } from "../../interfaces.mts"

const require = createRequire(import.meta.url)
export const issuer = "https://identity.example.test/workers"
const owner = (subject: string) => JSON.stringify([issuer, subject])
const row = z.record(z.string(), z.unknown())
const command = z.object({ input: z.object({
  TableName: z.string(), Key: row.optional(), ConditionExpression: z.string().optional(),
  ExpressionAttributeValues: row.optional(), UpdateExpression: z.string().optional(),
  ExclusiveStartKey: row.optional(), FilterExpression: z.string().optional(),
}) })
const text = (value: unknown) => answer(z.string(), value, "DynamoDB text")
const numeric = (value: unknown) => answer(z.number(), value, "DynamoDB number")

export function serviceException(module: string, name: string, options: object): Error {
  const constructor = field(record(require(module), module), name)
  if (typeof constructor !== "function") throw new Blocked("Unavailable SDK exception " + name)
  return Reflect.construct(constructor, [options])
}
function conflict(state?: unknown): never {
  throw serviceException("@aws-sdk/client-dynamodb", "ConditionalCheckFailedException", {
    $metadata: { httpStatusCode: 400 }, Item: state ? { state: { S: state } } : {},
  })
}

function claimsTable() {
  const items = new Map<string, Record<string, unknown>>()
  return (id: string, values: Record<string, unknown>, update?: string, condition?: string) => {
    const previous = items.get(id)
    if (!update) return { Item: previous }
    const value = { ...previous }
    if (values[":one"] !== undefined) {
      const attempts = numeric(previous?.attempts ?? 0)
      if (condition && previous && (previous.state !== values[":retryable"] ||
        attempts >= numeric(values[":limit"]) || numeric(previous.retryAt ?? 0) > numeric(values[":now"]))) {
        conflict(previous.state)
      }
      value.state = values[":pending"]
      value.attempts = attempts + numeric(values[":one"])
    } else if (values[":state"] !== undefined) {
      if (condition && (previous?.state !== values[":pending"] ||
        previous?.attempts !== values[":attempts"])) conflict(previous?.state)
      value.state = values[":state"]
      value.retryAt = values[":retryAt"]
    } else if (values[":rejected"] !== undefined) value.rejectedRegistration = values[":rejected"]
    else if (values[":decision"] !== undefined) value.preferPush ??= values[":decision"]
    else throw new Blocked("Unsupported delivery claim update")
    items.set(id, value)
    return { Attributes: { ...value } }
  }
}

function membership(person: Recipient) {
  return { issuer, accountSubject: person.subject, subject: owner(person.subject),
    projectId: person.project, roles: person.roles.map(stage => "worker:" + stage) }
}
function account(person: Recipient) {
  return { issuer, subject: person.subject, email: person.email, accountType: "Tenant",
    cognitoUsername: person.subject, handoffNotificationPreference:
      person.channels.length === 2 ? "both" : person.channels[0] ?? "off" }
}
function installation(person: Recipient, deviceToken: string | undefined, sequence: number) {
  return { installationId: person.device, issuer, subject: person.subject, owner: owner(person.subject),
    sequence, deviceToken, registeredAt: sequence, environment: "sandbox" }
}

export function directory({ recipients }: DeliveryInput) {
  const claims = claimsTable()
  const devices = new Map(recipients.map(person =>
    ["installation#" + person.device, installation(person, person.token, 1)] as const))
  const memberships = recipients.map(membership)
  const accounts = new Map(recipients.map(person => [owner(person.subject), account(person)] as const))
  const departed = new Set<string>()
  return {
    replace(previousToken: string, nextToken: string) {
      const person = recipients.find(entry => entry.token === previousToken)
      if (person) devices.set("installation#" + person.device, installation(person, nextToken, 2))
    },
    registrations: () => Object.fromEntries([...devices.values()].map(device =>
      [device.installationId, device.deviceToken ?? null] as const)),
    send(operation: unknown) {
      const { input } = answer(command, operation, "Handoff storage")
      const { TableName, Key, UpdateExpression, ConditionExpression } = input
      const values = input.ExpressionAttributeValues ?? {}
      if (TableName === "claims") return claims(text(Key?.deliveryId), values, UpdateExpression, ConditionExpression)
      if (TableName === "members") {
        if (Key) return { Item: memberships.find(m => !departed.has(m.subject)
          && m.projectId === Key.projectId && m.subject === Key.subject) }
        const matches = memberships.filter(m => m.projectId === values[":project"] &&
          (!input.FilterExpression || m.roles.includes(text(values[":role"]))))
        const start = input.ExclusiveStartKey
          ? matches.findIndex(m => m.subject === input.ExclusiveStartKey?.subject) + 1 : 0
        const Items = matches.slice(start, start + 2)
        // The grant can disappear between discovering the candidate and contacting the provider.
        for (const item of Items) {
          if (recipients.some(person => person.subject === item.accountSubject && person.withdrawAfterDiscovery)) {
            departed.add(item.subject)
          }
        }
        const last = Items.at(-1)
        return { Items, LastEvaluatedKey: last && start + Items.length < matches.length
          ? { projectId: last.projectId, subject: last.subject } : undefined }
      }
      if (TableName !== "accounts") throw new Blocked("Unknown handoff table " + TableName)
      if (!Key) return { Items: [...devices].filter(([, device]) =>
        device.owner === values[":owner"]).map(([sub]) => ({ sub })) }
      const id = text(Key.sub)
      const device = devices.get(id)
      if (!UpdateExpression) return { Item: device ? { ...device } : accounts.get(id) }
      if (!device || !UpdateExpression.startsWith("REMOVE")) throw new Blocked("Unknown registration operation")
      // Apply only conditions supplied by the production writer. An unconditional
      // removal must actually remove even a newly registered token.
      const guard = ConditionExpression ?? ""
      if ((guard.includes(":owner") && device.owner !== values[":owner"]) ||
          (guard.includes(":sequence") && device.sequence !== values[":sequence"]) ||
          (guard.includes(":token") && device.deviceToken !== values[":token"])) conflict()
      if (UpdateExpression.includes("deviceToken")) device.deviceToken = undefined
      return {}
    },
  }
}
