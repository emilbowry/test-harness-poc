import { defineAdapter } from "../../adapter.mts"
import { lookup } from "../../contracts/review.mts"
import { store } from "./archive.mts"

export default defineAdapter(lookup, async (input, load) => {
  const archive = store(load)
  archive.seed(input.past, true)
  if (input.hasCurrent) archive.seed(input.current, false)
  return archive.read(input.requested)
})
