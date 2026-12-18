import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import { choose } from "../../contracts/localdata.mts"
import { answer } from "../../interfaces.mts"
import { database } from "./database.mts"
import { present, workspace } from "./workspace.mts"

const destination = z.object({ selection: z.object({ workflowId: z.string(), selectedNavigatorId: z.string() }).optional() })
export default defineAdapter(choose, (input, load) => database(input.subject, load, api => {
  const environment = workspace(api, input)
  const workflowId = environment.open(input.current)
  if (input.held) environment.open(input.chosen)
  const initial = present(api, workflowId, input.current)
  if (initial.projection.train.entity.id !== input.current) return null
  const request = { workflowId, vehicleId: input.chosen, roleIndex: 0, isOnline: false }
  const response = answer(z.string(), api.fn("choose")(JSON.stringify(request)), "Sibling selection")
  const { selection } = answer(destination, JSON.parse(response), "Inspection destination")
  if (!selection) return null
  const { projection } = present(api, selection.workflowId, selection.selectedNavigatorId)
  return { subject: projection.train.entity.id, path: projection.chrome.dispatchEntityPath }
}))
