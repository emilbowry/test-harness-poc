import { z } from "zod"

const axis = z.number().min(0).max(1)
const point = z.object({ x: axis, y: axis, z: axis })
const severity = z.enum(["low", "medium", "high"])
const picture = z.array(z.int().min(0).max(255)).nonempty()
const category = z.object({ name: z.string(), options: z.array(z.string()).nonempty() })
const finding = z.object({
  id: z.string(), entry: z.string(), point, createdAt: z.string(), note: z.string(), severity,
})
export const scene = z.object({
  project: z.string(), asset: z.string(), worker: z.string(), opening: z.string(),
  categories: z.array(category).nonempty(), findings: z.array(finding),
})
const draft = z.object({
  point, note: z.string(), severity, catalogue: z.array(z.string()), pictures: z.array(picture),
})
const drag = z.object({ scene, draft, trace: z.array(point).nonempty(), saved: z.string().optional() })
const movement = z.object({ initial: draft, preview: point, restored: draft })
export const moveNew = { name: "Drag a draft finding", input: drag, output: movement }
export const cancel = { name: "Cancel a preview", input: drag, output: movement }
export const quantity = {
  name: "Alternate between quantity and position",
  input: z.object({ scene, draft, count: z.int().positive() }),
  output: z.object({
    initiallyOffered: z.boolean(), quantity: z.int().optional(), offeredWithCount: z.boolean(),
    movingWithCount: z.boolean(), offeredAfterClear: z.boolean(), movingAfterClear: z.boolean(),
  }),
}
export const relocate = {
  name: "Confirm a saved location", input: drag.extend({ saved: z.string() }),
  output: z.object({ before: point, preview: point, persisted: point, refreshed: point }),
}
const pick = z.object({ scene, selected: z.string(), visible: z.string() })
const diagram = z.object({ initialRows: z.array(z.string()), filteredRows: z.array(z.string()), pins: z.array(z.string()) })
export const pin = {
  name: "Open a filtered finding from the diagram", input: pick,
  output: diagram.extend({ editor: z.string().optional() }),
}
export const latePin = {
  name: "Change focus while resolving a filtered pin",
  input: pick.extend({ focus: z.enum(["otherRow", "filter"]) }),
  output: diagram.extend({ waiting: z.boolean(), initialFocus: z.string().optional(), finalFocus: z.string().optional(),
    editor: z.string().optional() }),
}
export const filter = {
  name: "Select every option of a partial filter",
  input: z.object({ scene, category: z.string(), reverse: z.boolean() }),
  output: z.object({ initial: z.array(z.string()), options: z.array(z.string()),
    selected: z.array(z.string()), cleared: z.array(z.string()) }),
}
export type Scene = z.infer<typeof scene>
export type Drag = z.infer<typeof drag>
export type Pick = z.infer<typeof pick>
