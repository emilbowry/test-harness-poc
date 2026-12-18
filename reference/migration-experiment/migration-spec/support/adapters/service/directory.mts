import { createRequire } from "node:module"
import { z } from "zod"
import type { Directory } from "../../contracts/directory.mts"
import type { Operations } from "../../production.mts"
import { decodeGrant, encodeGrant, roleType, type Format } from "../wire.mts"
import type { Grant } from "../../contracts/memberships.mts"
import { Blocked, Failure, answer, decode, prototype } from "../../interfaces.mts"

const require = createRequire(import.meta.url)
const command = z.object({ input: z.record(z.string(), z.unknown()) })
export type Parameters = z.infer<typeof command>["input"]
const key = z.object({ sub: z.string().optional(), subject: z.string().optional(), projectId: z.string().optional() })
const keyOf = (issuer: string, subject: string) => JSON.stringify([issuer, subject])
const username = (subject: string) => "cognito-" + subject
const primaryKey = (grant: Grant, issuer: string) => ({
  projectId: grant.tenant, subject: keyOf(issuer, grant.subject),
})
// A multi-role setup must be representable by the configured public
// membership interface. Never silently collapse it to the first Worker.
// The actual service still receives the independent fixture via storage.
export function establishMixed(input: Directory, load: Operations) {
  for (const membership of input.account.authority.memberships) {
    if (membership.roles.length <= 1) continue
    const format = load.accountFormat()
    const accept = load().fn("admitGrant")
    let raw: unknown
    try { raw = accept(encodeGrant(format, membership)) } catch (error) {
      if (!(error instanceof Error) || error.constructor !== Error) throw error
      throw new Failure("The configured membership operation rejected simultaneous roles", { cause: error })
    }
    const actual = decodeGrant(format, raw)
    if (actual.subject !== membership.subject || actual.tenant !== membership.tenant ||
      membership.roles.some(role => !actual.roles.includes(role))) {
      throw new Failure("The configured membership operation cannot establish the required simultaneous grants")
    }
  }
}

function stored(grant: Grant, issuer: string, format: Format) {
  if (format === "single-role") {
    if (grant.roles.length !== 1) throw new Blocked("Single-role storage requires a representable membership")
    const [role] = grant.roles
    return { ...primaryKey(grant, issuer), issuer, accountSubject: grant.subject,
      ...roleType(role!) === "worker" && { roleIndex: Number(role!.split(":")[1]) } }
  }
  const stage = (role: string) => role === "administrator" ? -1 : Number(role.split(":")[1])
  const roles = grant.roles.toSorted((a, b) => stage(a) - stage(b))
  const stages = roles.filter(role => role.startsWith("worker:"))
  return { ...primaryKey(grant, issuer), issuer, accountSubject: grant.subject, roles,
    revision: "f79087d5-ad5d-4bf1-81af-05e4912b50a2", slots: stages.map(role => "__worker-role-slot:" + role.split(":")[1] + ":0") }
}

export const policy = {
  tenant: { issuer: "tenant", clientId: "local" }, developer: { issuer: "developer", clientId: "maintenance" },
}
export const tables = { tenantIssuer: policy.tenant.issuer, developerIssuer: policy.developer.issuer,
  authorizationTable: "accounts", membershipsTable: "memberships" }

export function event(subject: string, path: string, pathParameters: Record<string, string>,
  selection: string[] = [], body?: unknown, method = body === undefined ? "GET" : "POST") {
  const now = Math.floor(Date.now() / 1000)
  return {
    path, pathParameters, httpMethod: method, body: body === undefined ? null : JSON.stringify(body),
    headers: selection.length ? { "X-Visaris-Active-Role": selection[0] } : {},
    multiValueHeaders: selection.length ? { "X-Visaris-Active-Role": selection } : {},
    requestContext: { requestTimeEpoch: now * 1000, authorizer: { claims: {
      iss: policy.tenant.issuer, aud: policy.tenant.clientId, sub: subject, token_use: "id",
      email: "token-alias@example.test", iat: String(now - 60), exp: String(now + 3600),
    } } },
  }
}

export const response = z.object({
  statusCode: z.int(), body: z.string(), headers: z.record(z.string(), z.string()).optional(),
})

type Service = "DynamoDB" | "Cognito" | "S3"
export type Intercept = (service: Service, input: Parameters) => object | undefined

/** The account index may lag. An eventually consistent base-table read sees
 * the preceding state, while a consistent read sees the committed data. */
export function directory({ account, previous }: Directory, format: Format, intercept?: Intercept) {
  const { subject, issuer, email } = account
  const identity = keyOf(issuer, subject)
  const current = account.authority.memberships
  const kinds = new Set(current.flatMap(m => m.roles.map(roleType)))
  const accountType = format === "role-set" ? "Tenant" : kinds.has("administrator") ? "Administrator" : "Worker"
  const principal = { sub: identity, issuer, subject, email, displayName: account.displayName, cognitoUsername: username(subject), accountType }
  const data = async (operation: unknown) => {
    if (format === "single-role" && kinds.size > 1) throw new Blocked("The directory cannot encode two account types")
    const { input } = decode(command, operation, "DynamoDB request")
    const custom = intercept?.("DynamoDB", input)
    if (custom) return custom
    const rows = input.ConsistentRead === true ? current : previous
    if (input.TableName === tables.authorizationTable) {
      if (answer(key, input.Key, "Account key").sub !== identity) return {}
      return { Item: rows.length ? { ...principal, membershipProjects: new Set(rows.map(m => m.tenant)) } : principal }
    }
    if (input.TableName === tables.membershipsTable) {
      if (input.Key) {
        const item = answer(key, input.Key, "Membership key")
        const grant = rows.find(row => item.projectId === row.tenant && item.subject === keyOf(issuer, row.subject))
        return grant ? { Item: stored(grant, issuer, format) } : {}
      }
      const values = answer(z.record(z.string(), z.unknown()), input.ExpressionAttributeValues, "Membership query")
      if (input.IndexName === "by-subject") {
        return { Items: previous.filter(row => values[":subject"] === keyOf(issuer, row.subject)).map(m => stored(m, issuer, format)) }
      }
      if (typeof values[":projectId"] === "string" && !values[":slotPrefix"]) {
        return { Items: rows.filter(row => row.tenant === values[":projectId"]).map(m => stored(m, issuer, format)) }
      }
    }
    throw new Blocked("Unhandled directory request " + JSON.stringify(input))
  }
  const cognito = async (operation: unknown) => {
    const { input } = decode(command, operation, "Cognito request")
    const custom = intercept?.("Cognito", input)
    if (custom) return custom
    if (input.Username === username(subject) || input.Username === subject || input.Username === email) return profile(subject, email)
    throw new Blocked("Unhandled profile request " + JSON.stringify(input))
  }
  const storage = async (operation: unknown) => {
    const { input } = decode(command, operation, "Object store request")
    const custom = intercept?.("S3", input)
    if (custom) return custom
    throw new Blocked("Unhandled configuration request " + JSON.stringify(input))
  }

  Object.assign(process.env, {
    AWS_REGION: "eu-west-2", AUTHZ_TABLE_NAME: tables.authorizationTable, MEMBERSHIPS_TABLE_NAME: tables.membershipsTable,
    SUBJECT_MEMBERSHIPS_INDEX_NAME: "by-subject", USER_POOL_ID: "eu-west-2_local", CONFIG_BUCKET: "configuration",
    TENANT_ISSUER: policy.tenant.issuer, TENANT_APP_CLIENT_ID: policy.tenant.clientId,
    DEVELOPER_ISSUER: policy.developer.issuer, DEVELOPER_APP_CLIENT_ID: policy.developer.clientId,
    AWS_EC2_METADATA_DISABLED: "true", TELEMETRY_ENVIRONMENT: "", TELEMETRY_DEPLOYMENT: "",
  })
  // Each adapter has a disposable Node process. No live SDK request leaves it.
  Object.assign(prototype(require("@aws-sdk/lib-dynamodb"), "DynamoDBDocumentClient"), { send: data })
  Object.assign(prototype(require("@aws-sdk/client-cognito-identity-provider"), "CognitoIdentityProviderClient"), { send: cognito })
  Object.assign(prototype(require("@aws-sdk/client-s3"), "S3Client"), { send: storage })
  return { send: data }
}

export function profile(subject: string, email: string) {
  return { Username: username(subject), UserStatus: "CONFIRMED", UserAttributes: [
    { Name: "sub", Value: subject }, { Name: "email", Value: email }, { Name: "email_verified", Value: "true" },
  ] }
}
