import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import { handoff } from "../../contracts/settlement.mts"
import { answer, pending } from "../../interfaces.mts"
import { call } from "../service/runtime.mts"
import { datum, node, storage } from "./storage.mts"

export default defineAdapter(handoff, async (input, load) => {
  const { project, workflow, asset, closing, decisions, opened, worked, saved } = input
  const author = "outgoing"
  const services = storage(load, input)
  const items = decisions.map((_, i) => "item-" + i)
  function packet(current: boolean) {
    const time = current ? worked : opened
    const datums = [datum(current ? "open" : "boundary", time, current ? 0 : closing, author),
      ...items.map((id, i) => datum((current ? "verdict-" : "prior-") + id, time,
        current ? (decisions[i] === "advance" ? 1 : -1) : closing, author))]
    return { nodes: [project, asset, ...items].map(node), datums,
      relations: [{ parent: project, child: asset }, ...items.map(child => ({ parent: asset, child }))],
      holdings: [project, ...items].map((name, i) => ({ node: name, datum: datums[i]!.id })) }
  }
  await call(services.cold, "settleFromEmpty", workflow, "pinned", packet(false), async () => {})
  const hot = {
    removeMember: async () => ({ token: saved,
      rows: { ...packet(true), workflowId: workflow, configurationId: "pinned", members: [] } }),
    replaceWithSuccessor: async () => {}, clearTerminal: async () => {}, publication: async () => null,
  }
  await pending(load().fn("signOff")({ ...services, hot }, project, workflow, author, closing), "Sign off")
  const reopened = await call(services.reopen().cold, "read", workflow)
  return answer(z.object({ handoffEvents: handoff.output.optional() }), reopened, "Committed work").handoffEvents ?? []
})
