import { z } from "zod"

const media = z.object({ picture: z.string(), declared: z.string() })
const item = z.object({
  id: z.string(), baseline: z.object({ text: z.string(), targetEntityId: z.string().optional() }),
  guidance: z.string(), referenceDigests: z.array(z.string()),
})
export const scope = z.object({
  configurationId: z.string(), path: z.array(z.object({ id: z.string(), index: z.number().optional() })),
  views: z.record(z.string(), z.string()),
})
export const storedItem = item.extend({ location: z.string() })
export type StoredItem = z.infer<typeof storedItem>
const published = z.object({
  project: z.string(), group: z.string(), dispatchKind: z.string(), asset: z.string(), sibling: z.string(),
  branch: z.string(), otherBranch: z.string(), view: z.string(), otherView: z.string(),
  media: z.array(media), revisions: z.array(z.array(item)).nonempty(),
})
export type Publication = z.infer<typeof published>
export const upload = {
  name: "Upload reference media", input: media.extend({ project: z.string() }),
  output: z.object({ accepted: z.boolean(), published: z.boolean() }),
}
export const publish = {
  name: "Publish and retrieve a version", input: published,
  output: z.array(z.object({ published: z.string(), retrieved: z.string(), scope, items: z.array(storedItem),
    photos: z.array(media), configurationId: z.string() })),
}

export const attachment = {
  name: "Resolve the applicable template from an inspection", input: published,
  output: z.object({ pin: z.string(), original: scope, sibling: z.boolean(), otherBranch: z.boolean(), otherView: z.boolean() }),
}
