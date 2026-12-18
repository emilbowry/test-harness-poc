import { defineAdapter } from "../../adapter.mts"
import { upload } from "../../contracts/publication.mts"
import { api } from "./api.mts"

export default defineAdapter(upload, async (input, load) => {
  const service = api(load, input.project)
  const reply = await service.put(input.picture, input.declared)
  return { accepted: reply.code >= 200 && reply.code < 300, published: service.files.size > 0 }
})
