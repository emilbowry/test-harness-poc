import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import { administration } from "../../contracts/directory.mts"
import { decodeGrant } from "../wire.mts"
import { answer, pending } from "../../interfaces.mts"
import { directory, establishMixed, event, response } from "./directory.mts"

const roster = z.object({ accounts: z.array(z.object({ membership: z.unknown() })) })
export default defineAdapter(administration, async (input, load) => {
  const format = load.accountFormat()
  directory(input, format)
  establishMixed(input, load)
  const request = event(input.account.subject, "/tenants/" + input.project + "/memberships",
    { tenant: input.project }, input.selection)
  const result = answer(response, await pending(load().fn("handle")(request), "List members"), "Roster response")
  const raw: unknown = result.body ? JSON.parse(result.body) : {}
  const exposed = roster.safeParse(raw)
  const rows = result.statusCode === 200 ? answer(roster, raw, "Roster").accounts : exposed.data?.accounts ?? []
  const members = rows.map(row => decodeGrant(format, row.membership))
  return { status: result.statusCode, members }
})
