import { z } from "zod"
import { workspace } from "./admin.mts"
import { report } from "./reportdata.mts"

export const query = workspace.extend({
  report, includeOpen: z.boolean(),
  interval: z.object({ from: z.string(), to: z.string() }).optional(),
})
export type Query = z.infer<typeof query>
const count = z.int().nonnegative()
const counts = z.object({ completed: count, open: count, defects: count, high: count.nullable() })
const destination = z.object({ asset: z.string(), branch: z.string(), completed: z.string() })
const visible = z.object({
  count, views: z.array(z.string()), board: z.array(z.string()), markers: z.array(z.object({ view: z.string(), count })),
})
export const hierarchy = {
  name: "Clear and restore a hierarchy selection",
  input: query.extend({ surface: z.enum(["summary", "dashboard"]), asset: z.string(), fleet: z.string().optional() }),
  output: z.object({ tree: z.string(), occurrences: count, before: visible, excluded: visible, restored: visible }),
}
export const indicators = { name: "Read Summary Report indicators", input: query, output: counts }
export const selection = {
  name: "Select an inspection scope", input: query,
  output: z.object({ inspections: count, defects: count, destinations: z.array(destination) }),
}
export const trends = {
  name: "Inspect completion trend periods", input: query,
  output: z.array(z.object({ day: z.string(), inspections: count, defects: count })),
}
export const ranking = {
  name: "Read ranked assets and open their report links", input: query,
  output: z.array(z.object({ asset: z.string(), defects: count, destinations: z.array(destination) })),
}
export const categories = {
  name: "Read the defect severity matrix", input: query,
  output: z.array(z.object({ category: z.string(), low: count, medium: count, high: count })),
}
export const views = {
  name: "Read defects across views", input: query,
  output: z.array(z.object({ view: z.string(), defects: count })),
}
export const rework = {
  name: "Read verification and rework indicators", input: query,
  output: z.object({ verified: count, returned: count, failedChecks: count, checks: count }),
}
export const grid = {
  name: "Read counts in the position grid", input: query,
  output: z.array(z.object({ cell: count, defects: count })),
}
export const positions = { name: "Read defect counts in car order", input: query, output: z.array(count) }
export const workbook = {
  name: "Read the exported summary workbook", input: query,
  output: z.object({ analyses: count, text: z.array(z.string()), formulae: z.array(z.string()) }),
}
export const pdf = {
  name: "Export and read a paginated summary", input: query,
  output: z.object({ pages: z.array(z.object({
    page: count.nullable(), total: count.nullable(), content: z.string(),
  })), summaryTitle: z.boolean(), dashboardOpened: z.boolean() }),
}
export const phases = { name: "Read in-progress phase labels", input: query, output: z.array(z.string()) }
