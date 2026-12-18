import { defineAdapter } from "../../adapter.mts"
import { active } from "../../contracts/localdata.mts"
import { Failure } from "../../interfaces.mts"
import { database } from "./database.mts"
import { present, workspace } from "./workspace.mts"

export default defineAdapter(active, (input, load) => database(input.subject, load, api => {
  const environment = workspace(api, input)
  const workflow = environment.open(input.current)
  for (const id of input.held) environment.open(id)
  for (const id of input.closed) environment.open(id, true)
  environment.advertise(input.advertised)
  const byWorkflow = new Map(input.assets.map(asset => [environment.id(asset), asset]))
  return present(api, workflow, input.current).activeSiblingIds.map(id => {
    const asset = byWorkflow.get(id)
    if (!asset) throw new Failure("Unknown sibling workflow " + id)
    return asset
  })
}))
