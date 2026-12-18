import { createRequire } from "node:module"
import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import { fcmRegistration, type SeededInstallation, type StoredInstallation } from "../../contracts/androidHandoff.mts"
import { answer, Blocked, Failure, field, method, pending, prototype, record } from "../../interfaces.mts"
import { issuer, serviceException } from "./directory.mts"

const require = createRequire(import.meta.url)

const clientId = "local"
const developerIssuer = "https://identity.example.test/developers"
const developerClientId = "maintenance"

const serviceEnvironment: Record<string, string> = {
  AWS_REGION: "eu-west-2",
  AUTHZ_TABLE_NAME: "accounts",
  TENANT_ISSUER: issuer,
  TENANT_APP_CLIENT_ID: clientId,
  DEVELOPER_ISSUER: developerIssuer,
  DEVELOPER_APP_CLIENT_ID: developerClientId,
  APNS_ENVIRONMENT: "sandbox",
  AWS_EC2_METADATA_DISABLED: "true",
  TELEMETRY_ENVIRONMENT: "",
  TELEMETRY_DEPLOYMENT: "",
}

const row = z.record(z.string(), z.unknown())
const dynamoCommand = z.object({
  input: z.object({
    TableName: z.string(),
    Key: row.optional(),
    Item: row.optional(),
    ConditionExpression: z.string().optional(),
    ExpressionAttributeValues: row.optional(),
    UpdateExpression: z.string().optional(),
    FilterExpression: z.string().optional(),
  }),
})
const gatewayResponse = z.object({
  statusCode: z.int(),
  body: z.string().optional(),
})

const owner = (subject: string) => JSON.stringify([issuer, subject])
const text = (value: unknown) => answer(z.string(), value, "DynamoDB text")
const numeric = (value: unknown) => answer(z.number(), value, "DynamoDB number")

function conflict(): never {
  throw serviceException("@aws-sdk/client-dynamodb", "ConditionalCheckFailedException", {
    $metadata: { httpStatusCode: 400 },
  })
}

function seededRecord(entry: SeededInstallation): Record<string, unknown> {
  return {
    sub: "installation#" + entry.installationId,
    installationId: entry.installationId,
    issuer,
    subject: entry.subject,
    owner: owner(entry.subject),
    sequence: entry.sequence,
    platform: entry.platform,
    deviceToken: entry.token,
    registeredAt: entry.sequence,
    ...(entry.platform === "apns" ? { environment: entry.environment ?? "sandbox" } : {}),
  }
}

function normalizePlatform(item: Record<string, unknown>): StoredInstallation["platform"] {
  const platform = item["platform"]
  if (platform === "fcm" || platform === "android") return "fcm"
  if (platform === "apns" || platform === "ios") return "apns"
  const environment = item["environment"]
  if (environment === "sandbox" || environment === "production") return "apns"
  return "unknown"
}

function normalizeStored(item: Record<string, unknown>): StoredInstallation {
  return {
    installationId: text(item["installationId"]),
    subject: text(item["subject"]),
    platform: normalizePlatform(item),
    token: typeof item["deviceToken"] === "string" ? item["deviceToken"] : null,
  }
}

function normalizeActive(entry: unknown): StoredInstallation {
  const obj = record(entry, "Active installation")
  const principal = record(field(obj, "principal"), "Installation principal")
  const installationId = answer(z.string(), field(obj, "installationId"), "Installation id")
  const subject = answer(z.string(), field(principal, "subject"), "Installation subject")
  const tokenValue = field(obj, "deviceToken")
  const environmentValue = field(obj, "environment")
  const platformValue = field(obj, "platform")
  const raw: Record<string, unknown> = {
    installationId,
    subject,
    platform: platformValue,
    deviceToken: tokenValue,
    environment: environmentValue,
  }
  return normalizeStored(raw)
}

function putRequest(step: SeededInstallation) {
  const now = Math.floor(Date.now() / 1000)
  const payload =
    step.platform === "fcm"
      ? { sequence: step.sequence, deviceToken: step.token, platform: "fcm" }
      : { sequence: step.sequence, deviceToken: step.token, environment: step.environment ?? "sandbox" }
  return {
    path: "/me/installations/" + step.installationId,
    pathParameters: { installationId: step.installationId },
    httpMethod: "PUT",
    headers: {},
    multiValueHeaders: {},
    body: JSON.stringify(payload),
    requestContext: {
      requestTimeEpoch: now * 1000,
      authorizer: {
        claims: {
          iss: issuer,
          aud: clientId,
          sub: step.subject,
          token_use: "id",
          email: step.subject + "@example.test",
          iat: String(now - 60),
          exp: String(now + 3600),
        },
      },
    },
  }
}

export default defineAdapter(fcmRegistration, async (input, load) => {
  const items = new Map<string, Record<string, unknown>>()
  for (const subject of input.accounts) {
    items.set(owner(subject), {
      sub: owner(subject),
      issuer,
      subject,
      email: subject + "@example.test",
      displayName: subject,
      accountType: load.accountFormat() === "single-role" ? "Worker" : "Tenant",
      cognitoUsername: subject,
    })
  }
  for (const entry of input.initial) {
    items.set("installation#" + entry.installationId, seededRecord(entry))
  }

  const restore: (() => void)[] = []
  function substitute(target: object, name: string, value: unknown) {
    const original = Object.getOwnPropertyDescriptor(target, name)
    restore.push(() => {
      if (original) Object.defineProperty(target, name, original)
      else Reflect.deleteProperty(target, name)
    })
    Object.assign(target, { [name]: value })
  }

  const previousEnv = new Map<string, string | undefined>()
  for (const [key, value] of Object.entries(serviceEnvironment)) {
    previousEnv.set(key, process.env[key])
    process.env[key] = value
  }
  restore.push(() => {
    for (const [key, value] of previousEnv) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })

  let problem: unknown
  try {
    substitute(prototype(require("@aws-sdk/lib-dynamodb"), "DynamoDBDocumentClient"), "send", async (command: unknown) => {
      try {
        const { input: req } = answer(dynamoCommand, command, "Installation storage")
        if (req.TableName !== "accounts") throw new Blocked("Unknown installation table " + req.TableName)
        const values = req.ExpressionAttributeValues ?? {}
        if (req.Item !== undefined) {
          const sub = text(req.Item["sub"])
          const existing = items.get(sub)
          const guard = req.ConditionExpression ?? ""
          if (guard.includes(":sequence") && existing !== undefined) {
            if (numeric(existing["sequence"]) >= numeric(values[":sequence"])) conflict()
          }
          items.set(sub, { ...req.Item })
          return {}
        }
        if (req.Key !== undefined) {
          const sub = text(req.Key["sub"])
          const existing = items.get(sub)
          if (!req.UpdateExpression) return { Item: existing ? { ...existing } : undefined }
          throw new Blocked("Unsupported installation update " + req.UpdateExpression)
        }
        const activeItems = [...items.entries()]
          .filter(([sub, item]) => sub.startsWith("installation#") && item["deviceToken"] !== undefined)
          .map(([, item]) => ({ ...item }))
        return { Items: activeItems }
      } catch (error) {
        if (error instanceof Blocked || error instanceof Failure) problem ??= error
        throw error
      }
    })

    const ops = load(true)
    const handle = ops.fn("handle")
    const createStore = ops.fn("store")

    const steps = []
    for (const step of input.steps) {
      const raw = await pending(handle(putRequest(step)), "Installation registration")
      if (problem) throw problem
      const reply = answer(gatewayResponse, raw, "Installation registration response")
      const active: StoredInstallation[] = []
      const store = record(createStore(serviceEnvironment), "Installation store")
      const iterable = record(method(store, "active")(), "Active installations")
      const iteratorFactory: unknown = Reflect.get(iterable, Symbol.asyncIterator)
      if (typeof iteratorFactory !== "function") {
        throw new Failure("Installation store active() did not return an async iterable")
      }
      try {
        for await (const entry of iterable as AsyncIterable<unknown>) {
          active.push(normalizeActive(entry))
        }
      } catch (cause) {
        if (cause instanceof Error && cause.constructor === Error && /malformed/i.test(cause.message)) {
          throw new Failure("Installation store rejected Android FCM registration record", { cause })
        }
        throw cause
      }
      if (problem) throw problem
      steps.push({ accepted: reply.statusCode >= 200 && reply.statusCode < 300, active })
    }
    return { steps }
  } finally {
    for (const undo of restore.reverse()) undo()
  }
})
