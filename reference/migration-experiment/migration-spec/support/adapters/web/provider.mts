import { z } from "zod"
import { Blocked, answer } from "../../interfaces.mts"

export type ApiRequest = { path: string, query: URLSearchParams, method: string, headers: Headers, body: unknown }
export type LocalApi = (request: ApiRequest) => Response | Promise<Response>
export type Challenge = { principal: string, ticket: string, field: "USERNAME" | "USER_ID_FOR_SRP" }
type Claims = Record<string, unknown>
const jwt = (claims: Claims) => ["header", Buffer.from(JSON.stringify(claims)).toString("base64url"), "sig"].join(".")
const params = z.object({
  AuthFlow: z.string().optional(),
  AuthParameters: z.object({ USERNAME: z.string().optional() }).optional(),
  ChallengeName: z.string().optional(), Session: z.string().optional(),
  ChallengeResponses: z.object({ USERNAME: z.string().optional(), NEW_PASSWORD: z.string().optional() }).optional(),
})

/** Only the external ID provider and the remote API are simulated. The
 * application and the Cognito client handle the browser session themselves. */
export function provider(subject: string, claims: Claims, api: LocalApi, challenge?: Challenge, expired = false) {
  const signIns: string[] = []
  const submissions: { principal: string | null, ticket: string | null, password: string | null }[] = []
  const requests: ApiRequest[] = []
  let unexpected: unknown
  const authenticate = () => {
    const now = Math.floor(Date.now() / 1000)
    const identity = { iss: "https://cognito-idp.us-east-1.amazonaws.com/us-east-1_local",
      sub: subject, exp: now + 3600, iat: now }
    return Response.json({ AuthenticationResult: {
      IdToken: jwt({ ...identity, ...claims }), AccessToken: jwt(identity),
      RefreshToken: "local-refresh-" + subject, TokenType: "Bearer", ExpiresIn: 3600,
    } })
  }
  const http: typeof fetch = async (address, options) => {
    try {
      const url = new URL(address instanceof Request ? address.url : String(address), "https://api.example.test")
      const headers = new Headers(options?.headers)
      const body: unknown = typeof options?.body === "string" ? JSON.parse(options.body) : null
      if (url.hostname === "cognito-idp.us-east-1.amazonaws.com") {
        const operation = headers.get("x-amz-target")?.split(".").at(-1)
        const data = answer(params, body, "Cognito request")
        if (operation === "InitiateAuth") {
          if (data.AuthFlow === "REFRESH_TOKEN_AUTH") return authenticate()
          signIns.push(data.AuthParameters?.USERNAME ?? "")
          if (!challenge) return authenticate()
          return Response.json({
            ChallengeName: "NEW_PASSWORD_REQUIRED", Session: challenge.ticket,
            ChallengeParameters: { [challenge.field]: challenge.principal, userAttributes: "{}", requiredAttributes: "[]" },
          })
        }
        if (operation === "RespondToAuthChallenge" && data.ChallengeName === "NEW_PASSWORD_REQUIRED") {
          submissions.push({ principal: data.ChallengeResponses?.USERNAME ?? null, ticket: data.Session ?? null,
            password: data.ChallengeResponses?.NEW_PASSWORD ?? null })
          if (expired) return Response.json({ __type: "NotAuthorizedException", message: "Expired" }, { status: 400 })
          return authenticate()
        }
        if (operation === "GlobalSignOut" || operation === "RevokeToken") return Response.json({})
        throw new Blocked("Unmodelled provider operation " + operation)
      }
      if (url.origin !== "https://api.example.test") throw new Blocked("Unexpected host " + url.origin)
      const request = { path: url.pathname, query: url.searchParams, method: options?.method ?? "GET", headers, body }
      requests.push(request)
      return await api(request)
    } catch (error) {
      unexpected = error
      throw error
    }
  }
  function verify() { if (unexpected) throw unexpected }
  return { http, signIns, submissions, requests, verify }
}
