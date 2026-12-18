import { generateKeyPairSync } from "node:crypto"
import { EventEmitter } from "node:events"
import { createRequire } from "node:module"
import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import { delivery, type DeliveryRequest } from "../../contracts/delivery.mts"
import { answer, Blocked, callable, Failure, pending, prototype, record } from "../../interfaces.mts"
import { directory, issuer, serviceException } from "./directory.mts"

const require = createRequire(import.meta.url)
const environment = {
  AWS_REGION: "eu-west-2", TENANT_ISSUER: issuer, USER_POOL_ID: "eu-west-2_local",
  AUTHZ_TABLE_NAME: "accounts", MEMBERSHIPS_TABLE_NAME: "members", INSTALLATION_OWNER_INDEX_NAME: "owner",
  HANDOFF_DELIVERY_TABLE_NAME: "claims", HANDOFF_EMAIL_FROM: "alerts@example.test",
  APNS_ENVIRONMENT: "sandbox", APNS_TOPIC: "test.application", APNS_KEY_ID: "local",
  APNS_TEAM_ID: "local", APNS_SIGNING_KEY_SECRET_ARN: "local",
}
const { privateKey } = generateKeyPairSync("ec", {
  namedCurve: "prime256v1", privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
})
const destination = z.object({ input: z.object({ Destination: z.object({ ToAddresses: z.array(z.string()).nonempty() }) }) })
const username = z.object({ input: z.object({ Username: z.string() }) })
const pushPath = z.object({ ":path": z.string().startsWith("/3/device/") })

export default defineAdapter(delivery, async (input, load) => {
  const { history, recipients } = input
  const database = directory(input)
  const requests: DeliveryRequest[] = []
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
      try { return send(command) }
      catch (error) {
        if (error instanceof Blocked || error instanceof Failure) problem ??= error
        throw error
      }
    })
  }
  function attempt(channel: DeliveryRequest["channel"], destination: string) {
    const outcome = round === 0 && history.kind === "retry" && channel === history.throttle ? "throttled"
      : round === 0 && history.kind === "reject" && channel === "push" ? "invalid" : "accepted"
    requests.push({ channel, destination, round, outcome })
    return outcome
  }

  try {
    // Relaunch delivery between attempts over the same simulated durable records.
    // Give both providers time to recover without delaying the test in real time.
    const start = Date.now()
    substitute(Date, "now", () => start + round * 3_600_000)
    sdk("lib-dynamodb", "DynamoDBDocumentClient", database.send)
    sdk("client-secrets-manager", "SecretsManagerClient", () => ({ SecretString: privateKey }))
    sdk("client-cognito-identity-provider", "CognitoIdentityProviderClient", command => {
      const { input } = answer(username, command, "Cognito user")
      const person = recipients.find(entry => entry.subject === input.Username)
      if (!person) return { Enabled: false }
      return { Username: person.subject, Enabled: true, UserAttributes: [
        { Name: "sub", Value: person.subject }, { Name: "email", Value: person.email },
        { Name: "email_verified", Value: "true" },
      ] }
    })
    sdk("client-ses", "SESClient", command => {
      const { input } = answer(destination, command, "Email destination")
      for (const address of input.Destination.ToAddresses) {
        if (attempt("email", address) === "throttled") {
          throw serviceException("@aws-sdk/client-ses", "SESServiceException", {
            name: "Throttling", $fault: "client", $metadata: { httpStatusCode: 429 },
          })
        }
      }
      return { MessageId: "accepted" }
    })
    substitute(record(require("node:http2"), "HTTP/2"), "connect", () => {
      const session = new EventEmitter()
      return Object.assign(session, {
        close: () => session.emit("close"),
        request(headers: unknown) {
          const token = answer(pushPath, headers, "Apple destination")[":path"].slice("/3/device/".length)
          const stream = new EventEmitter()
          return Object.assign(stream, {
            setEncoding() {}, setTimeout() {},
            end() {
              const outcome = attempt("push", token)
              if (outcome === "invalid" && history.kind === "reject") {
                // The registration changes while Apple is processing the original request.
                if (history.replacement !== null) database.replace(token, history.replacement)
                stream.emit("response", { ":status": history.reason === "BadDeviceToken" ? 400 : 410 })
                stream.emit("data", JSON.stringify({ reason: history.reason, timestamp: 1 }))
              } else stream.emit("response", { ":status": outcome === "throttled" ? 429 : 200 })
              stream.emit("end")
            },
          })
        },
      })
    })

    const fromEnvironment = load(true).fn("deliver")
    const rounds = history.kind === "dispatch" ? 1 : history.kind === "retry" ? 1 + history.replays : 2
    for (; round < rounds; round++) {
      const deliver = callable(fromEnvironment(environment, () => {}), "Handoff delivery")
      const generation = round > 0 && history.kind === "reject" ? history.nextGeneration : input.generation
      try {
        await pending(deliver({
          projectId: input.project, workflowId: input.workflow, generation,
          assetLabel: input.asset, targetRoleIndex: input.stage, targetPhase: input.stageName, openItemCount: input.open,
        }), "Handoff delivery")
      } catch (error) {
        if (problem) throw problem
        // A retryable provider response can ask the queue to replay the event.
        if (!(error instanceof Error && error.message === "Handoff notification delivery requires retry." && round === 0 &&
          requests.some(request => request.outcome === "throttled"))) throw error
      }
      if (problem) throw problem
    }
    return { requests, registrations: database.registrations() }
  } finally {
    for (const undo of restore.reverse()) undo()
  }
})
