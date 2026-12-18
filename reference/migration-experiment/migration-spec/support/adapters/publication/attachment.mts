import { defineAdapter } from "../../adapter.mts"
import { attachment } from "../../contracts/publication.mts"
import { Failure } from "../../interfaces.mts"
import { catalogue } from "./catalogue.mts"

export default defineAdapter(attachment, async (input, load) => {
  const { configurationId, submit, location, read } = await catalogue(input, load)
  await submit(0)
  const original = await read(location())
  if (!original) throw new Failure("No reference available for the original inspection")
  return { pin: configurationId, original: original.scope,
    sibling: await read(location(input.branch, input.sibling)) !== null,
    otherBranch: await read(location(input.otherBranch)) !== null,
    otherView: await read(location(input.branch, input.asset, input.otherView)) !== null }
})
