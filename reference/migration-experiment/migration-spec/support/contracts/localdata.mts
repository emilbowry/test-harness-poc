import { z } from "zod"

const point = z.tuple([z.number(), z.number(), z.number()])
// JSON cannot carry the three non-finite values. Decode the tags only at
// the storage call, where the operation takes numbers directly.
const axis = z.union([z.number(), z.enum(["NaN", "Infinity", "-Infinity"])])
const inspection = z.object({
  subject: z.string(), project: z.string(), unit: z.string(),
  dispatchKind: z.string(), assets: z.array(z.string()).nonempty(),
  current: z.string(), view: z.string(), opening: z.string(),
})
export type Inspection = z.infer<typeof inspection>

const holding = z.object({ createdAt: z.string(), witnessed: z.boolean() })
export const move = {
  name: "Move a saved observation and reopen storage",
  input: inspection.extend({
    item: z.string(), catalogue: z.boolean(), holdings: z.array(holding).nonempty(),
    initial: point, x: axis, y: axis, previousOpening: z.string().optional(),
  }),
  output: z.object({ before: point, after: point, accepted: z.boolean() }),
}

const option = z.object({ key: z.string(), kind: z.string(), label: z.string().nullable() })
const finding = z.object({ id: z.string(), path: z.array(option).nonempty(), createdAt: z.string() })
const choice = z.object({ depth: z.int().positive(), kind: z.string(), values: z.array(z.string()) })
const hierarchy = inspection.extend({
  findings: z.array(finding).nonempty(), displayNames: z.record(z.string(), z.string()),
  additionalPaths: z.array(z.array(option)), selections: z.array(choice),
})
export type Hierarchy = z.infer<typeof hierarchy>
export const filter = {
  name: "Select configured levels on the Work Surface",
  input: hierarchy,
  output: z.object({
    initial: z.array(z.string()), selected: z.array(z.string()).nullable(),
    filters: z.array(z.object({
      depth: z.number(), kind: z.string(), title: z.string(), options: z.array(z.string()),
    })),
  }),
}

export const offered = {
  name: "Work Surface sibling choices",
  input: inspection,
  output: z.array(z.string()),
}
export const active = {
  name: "Work Surface sibling observations",
  input: inspection.extend({ held: z.array(z.string()), advertised: z.array(z.string()), closed: z.array(z.string()) }),
  output: z.array(z.string()),
}
export const choose = {
  name: "Select a sibling and open its inspection",
  input: inspection.extend({ chosen: z.string(), held: z.boolean() }),
  output: z.object({ subject: z.string(), path: z.array(z.string()) }).nullable(),
}
