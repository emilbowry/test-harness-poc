import { defineAdapter } from "../../adapter.mts"
import { offered } from "../../contracts/localdata.mts"
import { database } from "./database.mts"
import { present, workspace } from "./workspace.mts"

export default defineAdapter(offered, (input, load) => database(input.subject, load, api => {
  const workflow = workspace(api, input).open(input.current)
  const result = present(api, workflow, input.current)
  return result.projection.train.entityTree.relations.map(item => item.id)
}))
