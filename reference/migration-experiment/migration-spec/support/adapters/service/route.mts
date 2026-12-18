import { callable, answer, pending, type Call } from "../../interfaces.mts"
import { event, policy, response } from "./directory.mts"

export function route(gateway: Call, handle: unknown) {
  const send = callable(gateway(handle, policy), "API gateway")
  return async (request: ReturnType<typeof event> & {
    isBase64Encoded?: boolean, queryStringParameters?: Record<string, string>,
  }) => {
    const raw = await pending(send(request), "API request")
    const reply = answer(response, raw, "API result")
    const body: unknown = reply.body ? JSON.parse(reply.body) : null
    return { code: reply.statusCode, body }
  }
}
