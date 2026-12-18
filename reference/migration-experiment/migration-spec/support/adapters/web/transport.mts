import { defineAdapter } from "../../adapter.mts"
import { transport } from "../../contracts/transport.mts"
import { callable, pending, Failure } from "../../interfaces.mts"

export default defineAdapter(transport, async (input, load) => {
  const calls: { url: string, role: string | null, authenticated: boolean }[] = []
  const request: typeof fetch = async (resource, init) => {
    const req = new Request(resource, init)
    calls.push({ url: req.url, role: req.headers.get("X-Visaris-Active-Role"),
      authenticated: req.headers.has("Authorization") })
    return Response.json({}, { status: calls.length === 1 && input.challenge ? 401 : 200 })
  }
  const session = { async getValidIdToken(refresh: boolean) { return refresh ? "fresh-token" : "current-token" } }
  const client = callable(load().fn("connect")(input.base, session, request,
    input.shell === "admin" ? "tenant" : "operations"), "API client")
  const headers = input.priorRole === null ? {} : { "X-Visaris-Active-Role": input.priorRole }
  const result = await pending(client(input.destination, { headers }, { auth: input.authenticated }), "Request")
  if (!(result instanceof Response)) throw new Failure("The web request returned no HTTP response")
  return calls
})
