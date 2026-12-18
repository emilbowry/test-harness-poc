import { defineAdapter } from "../../adapter.mts"
import { publish } from "../../contracts/publication.mts"
import { Failure } from "../../interfaces.mts"
import { catalogue } from "./catalogue.mts"

export default defineAdapter(publish, async (input, load) => {
  const service = await catalogue(input, load)
  const versions = []
  for (const index of input.revisions.keys()) versions.push(await service.submit(index))
  const results = []
  for (const published of versions) {
    const result = await service.read(service.location(), published)
    if (!result) throw new Failure("Published version unavailable")
    const photos = result.referenceMedia.map(link => ({ declared: link.digest, picture: service.download(link.url) }))
    results.push({ published, retrieved: result.receipt.versionId, scope: result.scope, items: result.items,
      photos, configurationId: service.configurationId })
  }
  return results
})
