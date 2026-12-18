import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import { heading } from "../../contracts/reportdata.mts"
import { answer } from "../../interfaces.mts"
import { tree } from "./dataset.mts"

export default defineAdapter(heading, (input, load) => {
  const { workflow, configuration } = tree(load, input)
  const result = load().fn("heading")(configuration, workflow)
  return answer(z.object({ title: z.string() }), result, "Archive heading").title
})
