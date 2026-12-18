import { defineAdapter } from "../../adapter.mts"
import { discovery } from "../../contracts/directory.mts"
import { z } from "zod"
import { decodeGrant } from "../wire.mts"
import { answer, Failure, pending } from "../../interfaces.mts"
import { directory, establishMixed, event, response } from "./directory.mts"

export default defineAdapter(discovery, async (input, load) => {
  const format = load.accountFormat()
  directory(input, format)
  establishMixed(input, load)
  const request = event(input.account.subject, "/me", {})
  const reply = await pending(load().fn("discover")(request), "Discovery").catch((cause: unknown) => {
    // The original single-role directory explicitly refuses an empty index.
    // Recognise only this domain rejection. Other exceptions remain runtime errors.
    if (format === "single-role" && input.previous.length === 0 && cause instanceof Error &&
        /holds no tenant memberships$/.test(cause.message)) {
      throw new Failure("Discovery rejected the first committed membership while its index was empty", { cause })
    }
    throw cause
  })
  const result = answer(response, reply, "Account service")
  const memberships = result.statusCode === 200
    ? answer(z.object({ authority: z.object({ memberships: z.array(z.unknown()) }) }),
        JSON.parse(result.body), "Discovered account").authority.memberships.map(m => decodeGrant(format, m)) : []
  return { status: result.statusCode, memberships }
})
