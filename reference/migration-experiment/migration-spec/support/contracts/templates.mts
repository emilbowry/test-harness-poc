import { z } from "zod"

const receipt = z.object({
  versionId: z.string(), publishedAt: z.string(),
  author: z.object({ issuer: z.string(), subject: z.string() }),
})
const point = z.object({ x: z.number(), y: z.number(), z: z.number() })
const reference = z.object({
  id: z.string(), baseline: z.string(), target: z.string(), guidance: z.string(), photos: z.array(z.string()),
})
const inspection = z.object({
  project: z.string(), unit: z.string(), vehicle: z.string(), sibling: z.string(),
  area: z.string(), alternative: z.string(), opening: z.string(), nextOpening: z.string(),
  openedAt: z.string(), observedAt: z.string(), receipt, replacement: receipt,
  references: z.array(reference).min(2), selected: z.string(),
  catalogue: z.array(z.string()).min(2), evidence: z.string(),
})
export type Inspection = z.infer<typeof inspection>

const request = z.object({
  project: z.string(), pin: z.string(), path: z.array(z.string()), views: z.record(z.string(), z.string()),
  items: z.array(z.object({ baseline: z.string(), guidance: z.string() })),
})
const publishing = z.object({
  preparedPin: z.string(), calls: z.array(request), receipt: receipt.optional(),
  refreshes: z.number(), canRetry: z.boolean(), retained: z.array(z.string()),
  nextVehicle: z.string().optional(), nextDraft: z.array(z.string()),
})
export const publication = { name: "Confirm inspection template", input: inspection, output: publishing }
export const refresh = {
  name: "Retry template after temporary refresh failure",
  input: inspection.extend({ changeInspection: z.boolean() }), output: publishing,
}
export const recovery = {
  name: "Reopen offline guidance", input: inspection,
  output: z.array(z.object({ id: z.string(), guidance: z.string(), photos: z.array(z.string()) })),
}
export const newDefect = {
  name: "Start an observed defect", input: inspection.extend({ location: point }),
  output: z.object({ neededPoint: z.boolean(), text: z.string(), target: z.string().optional(), position: point.optional() }),
}
export const obsolete = {
  name: "Save after reference refresh",
  input: inspection.extend({ location: point, refresh: z.enum(["withdrawn", "superseded", "unauthorized", "unchanged"]) }),
  output: z.object({ wasReady: z.boolean(), refreshed: z.boolean(), saved: z.array(point) }),
}
const progress = z.object({
  before: z.array(z.string()), after: z.array(z.string()), offered: z.array(z.string()),
  opening: z.string(), version: z.string(),
})
export const marked = {
  name: "Reopen a checked inspection", input: inspection.extend({ taps: z.int().positive() }), output: progress,
}
export const boundary = {
  name: "Reopen a changed inspection",
  input: inspection.extend({ change: z.enum(["opening", "version"]) }), output: progress,
}
export const filtered = {
  name: "Visit every checklist entry with the snag hidden",
  input: inspection.extend({ location: point, visibleCell: z.int().positive() }),
  output: z.object({ before: z.number(), after: z.number(), offered: z.array(z.string()) }),
}
