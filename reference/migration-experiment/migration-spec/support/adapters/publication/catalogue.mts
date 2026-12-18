import { z } from "zod"
import { scope, storedItem, type Publication } from "../../contracts/publication.mts"
import { plant } from "../../fixtures/plant.mts"
import { answer, Failure } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import { api } from "./api.mts"

const receipt = z.object({ versionId: z.string().min(1) })
const reply = z.object({ template: z.object({
  receipt, scope, items: z.array(storedItem),
  referenceMedia: z.array(z.object({ digest: z.string(), url: z.string() })),
}).nullable() })

export async function catalogue(input: Publication, load: Operations) {
  const { project, dispatchKind, branch, otherBranch, asset, sibling, view } = input
  const graph = plant(project, dispatchKind, [branch, otherBranch], [asset, sibling], {}, input.group)
  const configurationId = answer(z.string(), load().fn("identify")(graph), "Pinned configuration")
  const configuration = { ...graph, configuration_id: configurationId }
  const author = api(load, project, configuration)
  const location = (path = branch, target = asset, side = view) => ({
    configurationId, path: [project, path, input.group, target].map(id => ({ id })), views: { Side: side },
  })
  for (const photo of input.media) {
    const result = await author.put(photo.picture, photo.declared)
    if (result.code !== 200) throw new Failure("Valid media rejected " + JSON.stringify(result.body))
  }
  return {
    configurationId, location,
    async submit(index: number) {
      const res = await author.publish({ scope: location(), submissionId: "request-" + index,
        items: input.revisions[index]!.map(item => ({ ...item, location: "n/a" })) })
      if (res.code !== 200) throw new Failure("Publication rejected " + res.code + " " + JSON.stringify(res.body))
      return answer(receipt, res.body, "Publication receipt").versionId
    },
    async read(query: ReturnType<typeof location>, version?: string) {
      const reader = api(load, project, configuration, author.files)
      const res = await reader.read(query, version)
      if (res.code === 404) return null
      if (res.code !== 200) throw new Failure("Resolution rejected " + res.code + " " + JSON.stringify(res.body))
      return answer(reply, res.body, "Resolved template").template
    },
    download(url: string) {
      const address = new URL(url)
      const bytes = address.origin === "https://media.example.test" && author.files.get(address.pathname.slice(1))
      if (!bytes) throw new Failure("Reference media link does not resolve to a stored image")
      return Buffer.from(bytes).toString("base64")
    },
  }
}
