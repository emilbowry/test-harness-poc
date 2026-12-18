import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import { move } from "../../contracts/localdata.mts"
import { answer, Failure } from "../../interfaces.mts"
import { database } from "./database.mts"
import { workspace } from "./workspace.mts"

const stored = z.object({
  localData: z.object({
    nodes: z.array(z.object({ node: z.string(),
      meta_data: z.object({ location: z.union([move.output.shape.after, z.literal("n/a")]) }) })),
  }),
})
const result = z.object({ status: z.enum(["applied", "rejected"]) })

export default defineAdapter(move, (input, load) => database(input.subject, load, api => {
  const { current, catalogue, item, initial, holdings, x, y } = input
  const environment = workspace(api, input, {
    paths: [[{ key: "catalogued-gasket", kind: "Seal", label: "Gasket" }]], names: {},
  })
  // A restored history can have old or witnessed holdings alongside private work.
  const restored = catalogue || holdings.some(entry => entry.witnessed || entry.createdAt < input.opening)
  const workflowId = environment.open(current, false, restored ? { item, location: initial, holdings, previousOpening: input.previousOpening } : undefined)
  if (!restored) environment.create(workflowId, ["catalogued-gasket"], item, holdings[0]!.createdAt, initial)
  function read() {
    const state = answer(stored, load(true).fn("read")(workflowId), "Reopened inspection")
    const position = state.localData.nodes.find(value => value.node === item)?.meta_data.location
    if (!position || position === "n/a") throw new Failure("The saved item has no position")
    return position
  }
  const before = read()
  const status = answer(result, api.fn("move")({ workflowId, roleIndex: 0, node: item, x: Number(x), y: Number(y) }),
    "Move result")
  return { before, after: read(), accepted: status.status === "applied" }
}))
