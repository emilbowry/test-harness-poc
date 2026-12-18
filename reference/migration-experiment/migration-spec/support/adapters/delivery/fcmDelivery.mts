import { generateKeyPairSync } from "node:crypto"
import { EventEmitter } from "node:events"
import { createRequire } from "node:module"
import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import {
  fcmDelivery,
  type FcmDeliveryInput,
  type FcmDeliveryRequest,
  type FcmPayload,
  type FcmRecipient,
} from "../../contracts/androidHandoff.mts"
import { answer, Blocked, callable, Failure, pending, prototype, record } from "../../interfaces.mts"
import { issuer, serviceException } from "./directory.mts"

const require = createRequire(import.meta.url)

const environment = {
  AWS_REGION: "eu-west-2",
  TENANT_ISSUER: issuer,
  USER_POOL_ID: "eu-west-2_local",
  AUTHZ_TABLE_NAME: "accounts",
  MEMBERSHIPS_TABLE_NAME: "members",
  INSTALLATION_OWNER_INDEX_NAME: "owner",
  HANDOFF_DELIVERY_TABLE_NAME: "claims",
  HANDOFF_EMAIL_FROM: "alerts@example.test",
  APNS_ENVIRONMENT: "sandbox",
  APNS_TOPIC: "test.application",
  APNS_KEY_ID: "local",
  APNS_TEAM_ID: "local",
  APNS_SIGNING_KEY_SECRET_ARN: "arn:aws:secretsmanager:eu-west-2:000000000000:secret:apns-key",
  FCM_PROJECT_ID: "visaris-inspect-test",
  FCM_SERVICE_ACCOUNT_SECRET_ARN: "arn:aws:secretsmanager:eu-west-2:000000000000:secret:fcm-service-account",
}

const { privateKey: apnsPrivateKey } = generateKeyPairSync("ec", {
  namedCurve: "prime256v1",
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
})

const { privateKey: fcmPrivateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
})

const fcmServiceAccountSecret = JSON.stringify({
  type: "service_account",
  project_id: environment.FCM_PROJECT_ID,
  private_key_id: "local-fcm-key",
  private_key: fcmPrivateKey,
  client_email: `fcm@${environment.FCM_PROJECT_ID}.iam.gserviceaccount.com`,
  token_uri: "https://oauth2.googleapis.com/token",
})

const owner = (subject: string) => JSON.stringify([issuer, subject])
const row = z.record(z.string(), z.unknown())
const dynamoCommand = z.object({
  input: z.object({
    TableName: z.string(),
    Key: row.optional(),
    ConditionExpression: z.string().optional(),
    ExpressionAttributeValues: row.optional(),
    UpdateExpression: z.string().optional(),
    ExclusiveStartKey: row.optional(),
    FilterExpression: z.string().optional(),
  }),
})
const secretCommand = z.object({ input: z.object({ SecretId: z.string().optional() }) })
const destination = z.object({ input: z.object({ Destination: z.object({ ToAddresses: z.array(z.string()).nonempty() }) }) })
const username = z.object({ input: z.object({ Username: z.string() }) })
const pushPath = z.object({ ":path": z.string().startsWith("/3/device/") })
const fcmBody = z.object({
  message: z.object({
    token: z.string().min(1),
    notification: z.object({ title: z.string().optional(), body: z.string().optional() }).optional(),
    data: z.record(z.string(), z.string()).optional(),
  }),
})

const text = (value: unknown) => answer(z.string(), value, "DynamoDB text")
const numeric = (value: unknown) => answer(z.number(), value, "DynamoDB number")

function conflict(state?: unknown): never {
  throw serviceException("@aws-sdk/client-dynamodb", "ConditionalCheckFailedException", {
    $metadata: { httpStatusCode: 400 },
    Item: state ? { state: { S: state } } : {},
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
      if (
        condition &&
        previous &&
        (previous.state !== values[":retryable"] ||
          attempts >= numeric(values[":limit"]) ||
          numeric(previous.retryAt ?? 0) > numeric(values[":now"]))
      ) {
        conflict(previous.state)
      }
      value.state = values[":pending"]
      value.attempts = attempts + numeric(values[":one"])
    } else if (values[":state"] !== undefined) {
      if (condition && (previous?.state !== values[":pending"] || previous?.attempts !== values[":attempts"])) {
        conflict(previous?.state)
      }
      value.state = values[":state"]
      value.retryAt = values[":retryAt"]
    } else if (values[":rejected"] !== undefined) {
      value.rejectedRegistration = values[":rejected"]
    } else if (values[":decision"] !== undefined) {
      value.preferPush ??= values[":decision"]
    } else {
      throw new Blocked("Unsupported delivery claim update")
    }
    items.set(id, value)
    return { Attributes: { ...value } }
  }
}

type Format = "single-role" | "role-set"

function membership(person: FcmRecipient, format: Format) {
  if (format === "single-role" && person.roles.length !== 1) {
    throw new Failure("This directory cannot represent concurrent Worker grants in one project")
  }
  return {
    issuer,
    accountSubject: person.subject,
    subject: owner(person.subject),
    projectId: person.project,
    ...(format === "single-role" ? { roleIndex: person.roles[0] }
        : { roles: person.roles.map(stage => "worker:" + stage) }),
  }
}

function account(person: FcmRecipient, format: Format) {
  return {
    issuer,
    subject: person.subject,
    email: person.email,
    accountType: format === "role-set" ? "Tenant" : "Worker",
    displayName: person.subject,
    cognitoUsername: person.subject,
    handoffNotificationPreference: person.channels.length === 2 ? "both" : person.channels[0] ?? "off",
  }
}

interface StoredDevice {
  installationId: string
  issuer: string
  subject: string
  owner: string
  sequence: number
  platform: "fcm" | "apns"
  deviceToken: string | undefined
  registeredAt: number
  environment?: "sandbox" | "production"
}

function installation(person: FcmRecipient, deviceToken: string | undefined, sequence: number): StoredDevice {
  return {
    installationId: person.device,
    issuer,
    subject: person.subject,
    owner: owner(person.subject),
    sequence,
    platform: person.platform,
    deviceToken,
    registeredAt: sequence,
    ...(person.platform === "apns" ? { environment: "sandbox" as const } : {}),
  }
}

function fcmDirectory({ recipients }: FcmDeliveryInput, format: Format) {
  const claims = claimsTable()
  const devices = new Map<string, StoredDevice>(
    recipients.map(person => ["installation#" + person.device, installation(person, person.token, 1)] as const),
  )
  const memberships = recipients.map(person => membership(person, format))
  const accounts = new Map(recipients.map(person => [owner(person.subject), account(person, format)] as const))
  const departed = new Set<string>()
  return {
    replace(previousToken: string, nextToken: string) {
      const person = recipients.find(entry => entry.token === previousToken)
      if (person) devices.set("installation#" + person.device, installation(person, nextToken, 2))
    },
    registrations: () =>
      Object.fromEntries([...devices.values()].map(device => [device.installationId, device.deviceToken ?? null] as const)),
    send(operation: unknown) {
      const { input } = answer(dynamoCommand, operation, "Handoff storage")
      const { TableName, Key, UpdateExpression, ConditionExpression } = input
      const values = input.ExpressionAttributeValues ?? {}
      if (TableName === "claims") return claims(text(Key?.deliveryId), values, UpdateExpression, ConditionExpression)
      if (TableName === "members") {
        if (Key) {
          return {
            Item: memberships.find(
              m => !departed.has(m.subject) && m.projectId === Key.projectId && m.subject === Key.subject,
            ),
          }
        }
        const matches = memberships.filter(
          m => m.projectId === values[":project"] && (!input.FilterExpression ||
            ("roles" in m ? m.roles.includes(text(values[":role"])) : m.roleIndex === values[":role"])),
        )
        const start = input.ExclusiveStartKey
          ? matches.findIndex(m => m.subject === input.ExclusiveStartKey?.subject) + 1
          : 0
        const Items = matches.slice(start, start + 2)
        // The grant can disappear between discovering the candidate and contacting the provider.
        for (const item of Items) {
          if (recipients.some(person => person.subject === item.accountSubject && person.withdrawAfterDiscovery)) {
            departed.add(item.subject)
          }
        }
        const last = Items.at(-1)
        return {
          Items,
          LastEvaluatedKey:
            last && start + Items.length < matches.length
              ? { projectId: last.projectId, subject: last.subject }
              : undefined,
        }
      }
      if (TableName !== "accounts") throw new Blocked("Unknown handoff table " + TableName)
      if (!Key) {
        return {
          Items: [...devices]
            .filter(([, device]) => device.owner === values[":owner"])
            .map(([sub]) => ({ sub })),
        }
      }
      const id = text(Key.sub)
      const device = devices.get(id)
      if (!UpdateExpression) return { Item: device ? { ...device } : accounts.get(id) }
      if (!device || !UpdateExpression.startsWith("REMOVE")) throw new Blocked("Unknown registration operation")
      // Apply only conditions supplied by the production writer. An unconditional
      // removal must actually remove even a newly registered token.
      const guard = ConditionExpression ?? ""
      if (
        (guard.includes(":owner") && device.owner !== values[":owner"]) ||
        (guard.includes(":sequence") && device.sequence !== values[":sequence"]) ||
        (guard.includes(":token") && device.deviceToken !== values[":token"]) ||
        (guard.includes(":platform") && device.platform !== values[":platform"])
      ) {
        conflict()
      }
      if (UpdateExpression.includes("deviceToken")) device.deviceToken = undefined
      if (UpdateExpression.includes("environment")) delete device.environment
      return {}
    },
  }
}

async function readFetchBody(resource: unknown, init: RequestInit | undefined): Promise<string> {
  if (resource instanceof Request) return resource.text()
  const body = init?.body
  if (typeof body === "string") return body
  if (body instanceof Uint8Array) return new TextDecoder().decode(body)
  if (body instanceof URLSearchParams) return body.toString()
  if (body == null) return ""
  throw new Failure("Unsupported FCM HTTP request body")
}

function readAuthorization(resource: unknown, init: RequestInit | undefined): string | null {
  if (resource instanceof Request) return resource.headers.get("authorization")
  const headers = init?.headers
  if (!headers) return null
  if (headers instanceof Headers) return headers.get("authorization")
  if (Array.isArray(headers)) {
    const match = headers.find(entry => entry[0]?.toLowerCase() === "authorization")
    return match?.[1] ?? null
  }
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === "authorization") return value
  }
  return null
}

function parseFcmPayload(raw: string): { token: string; payload: FcmPayload } {
  let parsedJson: unknown
  try {
    parsedJson = JSON.parse(raw)
  } catch (cause) {
    throw new Failure("FCM request body is not valid JSON", { cause })
  }
  const { message } = answer(fcmBody, parsedJson, "FCM message")
  const data = message.data ?? {}
  const notification = message.notification
  const payload: FcmPayload = {
    ...(data.projectId !== undefined ? { project: data.projectId } : {}),
    ...(data.workflowId !== undefined ? { workflow: data.workflowId } : {}),
    ...(data.targetRole !== undefined && /^\d+$/.test(data.targetRole) ? { stage: Number(data.targetRole) } : {}),
    ...(data.assetLabel !== undefined ? { asset: data.assetLabel } : {}),
    ...(data.targetPhase !== undefined ? { stageName: data.targetPhase } : {}),
    ...(data.openItemCount !== undefined && /^\d+$/.test(data.openItemCount) ? { open: Number(data.openItemCount) } : {}),
    ...(notification?.title !== undefined ? { title: notification.title } : {}),
    ...(notification?.body !== undefined ? { body: notification.body } : {}),
  }
  return { token: message.token, payload }
}

export default defineAdapter(fcmDelivery, async (input, load) => {
  const { history, recipients } = input
  const database = fcmDirectory(input, load.accountFormat())
  const requests: FcmDeliveryRequest[] = []
  let round = 0
  let problem: unknown
  const restore: (() => void)[] = []

  function substitute(target: object, name: string, value: unknown) {
    const original = Object.getOwnPropertyDescriptor(target, name)
    restore.push(() => {
      if (original) Object.defineProperty(target, name, original)
      else Reflect.deleteProperty(target, name)
    })
    Object.assign(target, { [name]: value })
  }

  function sdk(module: string, client: string, send: (command: unknown) => object) {
    substitute(prototype(require("@aws-sdk/" + module), client), "send", async (command: unknown) => {
      try {
        return send(command)
      } catch (error) {
        if (error instanceof Blocked || error instanceof Failure) problem ??= error
        throw error
      }
    })
  }

  function attempt(channel: FcmDeliveryRequest["channel"], destinationId: string, payload?: FcmPayload) {
    const outcome =
      round === 0 && history.kind === "retry" && channel === history.throttle
        ? "throttled"
        : round === 0 && history.kind === "reject" && channel === "fcm"
          ? "invalid"
          : "accepted"
    requests.push({
      channel,
      destination: destinationId,
      round,
      outcome,
      ...(payload !== undefined ? { payload } : {}),
    })
    return outcome
  }

  try {
    // Relaunch delivery between attempts over the same simulated durable records.
    // Advance simulated time across retry rounds without delaying the test in real time.
    const start = Date.now()
    substitute(Date, "now", () => start + round * 3_600_000)
    sdk("lib-dynamodb", "DynamoDBDocumentClient", database.send)
    sdk("client-secrets-manager", "SecretsManagerClient", command => {
      const { input: secret } = answer(secretCommand, command, "Secrets Manager request")
      if (secret.SecretId === environment.FCM_SERVICE_ACCOUNT_SECRET_ARN) {
        return { SecretString: fcmServiceAccountSecret }
      }
      return { SecretString: apnsPrivateKey }
    })
    sdk("client-cognito-identity-provider", "CognitoIdentityProviderClient", command => {
      const { input: user } = answer(username, command, "Cognito user")
      const person = recipients.find(entry => entry.subject === user.Username)
      if (!person) return { Enabled: false }
      return {
        Username: person.subject,
        Enabled: true,
        UserAttributes: [
          { Name: "sub", Value: person.subject },
          { Name: "email", Value: person.email },
          { Name: "email_verified", Value: "true" },
        ],
      }
    })
    sdk("client-ses", "SESClient", command => {
      const { input: email } = answer(destination, command, "Email destination")
      for (const address of email.Destination.ToAddresses) {
        if (attempt("email", address) === "throttled") {
          throw serviceException("@aws-sdk/client-ses", "SESServiceException", {
            name: "Throttling",
            $fault: "client",
            $metadata: { httpStatusCode: 429 },
          })
        }
      }
      return { MessageId: "accepted" }
    })

    // Intercept APNs HTTP/2 sessions for mixed APNs + FCM recipient scenarios.
    substitute(record(require("node:http2"), "HTTP/2"), "connect", () => {
      const session = new EventEmitter()
      return Object.assign(session, {
        close: () => session.emit("close"),
        request(headers: unknown) {
          const token = answer(pushPath, headers, "Apple destination")[":path"].slice("/3/device/".length)
          const stream = new EventEmitter()
          return Object.assign(stream, {
            setEncoding() {},
            setTimeout() {},
            end() {
              attempt("apns", token)
              stream.emit("response", { ":status": 200 })
              stream.emit("end")
            },
          })
        },
      })
    })

    // Intercept Google OAuth2 token exchange and FCM HTTP v1 message dispatch.
    const fcmEndpoint = `https://fcm.googleapis.com/v1/projects/${environment.FCM_PROJECT_ID}/messages:send`
    substitute(globalThis, "fetch", async (resource: unknown, init?: RequestInit) => {
      const url =
        typeof resource === "string"
          ? resource
          : resource instanceof URL
            ? resource.href
            : resource instanceof Request
              ? resource.url
              : ""
      if (url === "https://oauth2.googleapis.com/token") {
        return new Response(
          JSON.stringify({ access_token: "local-fcm-access-token", expires_in: 3600, token_type: "Bearer" }),
          { status: 200, headers: { "content-type": "application/json" } },
        )
      }
      if (url === fcmEndpoint) {
        const auth = readAuthorization(resource, init)
        if (!auth || !auth.toLowerCase().startsWith("bearer ")) {
          const error = new Failure("FCM request did not include a Bearer OAuth2 token")
          problem ??= error
          throw error
        }
        try {
          const { token, payload } = parseFcmPayload(await readFetchBody(resource, init))
          const outcome = attempt("fcm", token, payload)
          if (outcome === "invalid" && history.kind === "reject") {
            // The registration changes while Firebase is processing the original request.
            if (history.replacement !== null) database.replace(token, history.replacement)
            const status = history.reason === "UNREGISTERED" ? 404 : 400
            const grpcStatus = history.reason === "UNREGISTERED" ? "NOT_FOUND" : "INVALID_ARGUMENT"
            return new Response(
              JSON.stringify({
                error: {
                  code: status,
                  message: history.reason,
                  status: grpcStatus,
                  details: [
                    { "@type": "type.googleapis.com/google.firebase.fcm.v1.FcmError", errorCode: history.reason },
                  ],
                },
              }),
              { status, headers: { "content-type": "application/json" } },
            )
          }
          if (outcome === "throttled") {
            return new Response(
              JSON.stringify({
                error: {
                  code: 429,
                  message: "Quota exceeded",
                  status: "RESOURCE_EXHAUSTED",
                  details: [
                    { "@type": "type.googleapis.com/google.firebase.fcm.v1.FcmError", errorCode: "QUOTA_EXCEEDED" },
                  ],
                },
              }),
              { status: 429, headers: { "content-type": "application/json", "retry-after": "60" } },
            )
          }
          return new Response(
            JSON.stringify({ name: `projects/${environment.FCM_PROJECT_ID}/messages/accepted` }),
            { status: 200, headers: { "content-type": "application/json" } },
          )
        } catch (error) {
          if (error instanceof Blocked || error instanceof Failure) problem ??= error
          throw error
        }
      }
      const blocked = new Blocked("Unexpected HTTP request " + url)
      problem ??= blocked
      throw blocked
    })

    const ops = load(true)
    const fromEnvironment = ops.fn("deliver")
    const rounds = history.kind === "dispatch" ? 1 : history.kind === "retry" ? 1 + history.replays : 2
    for (; round < rounds; round++) {
      const deliver = callable(fromEnvironment(environment, () => {}), "Handoff delivery")
      const generation = round > 0 && history.kind === "reject" ? history.nextGeneration : input.generation
      try {
        await pending(
          deliver({
            projectId: input.project,
            workflowId: input.workflow,
            generation,
            assetLabel: input.asset,
            targetRoleIndex: input.stage,
            targetPhase: input.stageName,
            openItemCount: input.open,
          }),
          "Handoff delivery",
        )
      } catch (error) {
        if (problem) throw problem
        // A retryable provider response asks the queue to replay the event.
        if (
          !(
            error instanceof Error &&
            error.message === "Handoff notification delivery requires retry." &&
            round === 0 &&
            requests.some(request => request.outcome === "throttled")
          )
        ) {
          throw error
        }
      }
      if (problem) throw problem
    }
    return { requests, registrations: database.registrations() }
  } finally {
    for (const undo of restore.reverse()) undo()
  }
})
