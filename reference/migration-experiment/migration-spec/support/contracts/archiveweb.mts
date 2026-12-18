import { z } from "zod"
import { workspace } from "./admin.mts"
import { report } from "./reportdata.mts"

const reports = workspace.extend({ report })
const chosen = reports.extend({ selected: z.int().nonnegative() })
const results = z.array(z.string())
export const discovery = {
  name: "Search across archive pages",
  input: reports.extend({ search: z.string(), from: z.string(), through: z.string(), asset: z.string(), view: z.string() }),
  output: z.object({ text: results, lower: results, interval: results, asset: results, view: results }),
}
export const pending = {
  name: "Replace an in-flight discovery",
  input: reports.extend({ initial: z.string(), next: z.string(), other: report.nullable() }),
  output: z.object({ before: results, after: results }),
}
export const photographs = {
  name: "Inspect archive evidence by keyboard",
  input: chosen.extend({
    images: z.record(z.string(), z.string()), start: z.int().nonnegative(),
    keys: z.array(z.enum(["ArrowRight", "ArrowLeft"])),
  }),
  output: z.object({ opened: z.string(), seen: results, dismissed: z.boolean() }),
}
export const grouping = {
  name: "Group archived contributions by finding",
  input: chosen,
  output: z.string(),
}
export const exact = {
  name: "Export a particular completion",
  input: chosen.extend({ substitute: z.int().nonnegative().nullable() }),
  output: z.object({ requests: z.array(z.string().nullable()), text: z.string().nullable() }),
}
export const selection = {
  name: "Change a bulk export selection",
  input: reports.extend({ order: z.array(z.int()), remove: z.int() }),
  output: z.object({ atLimit: results, attempted: results, removed: results, replaced: results }),
}
export const partial = {
  name: "Download a partial batch and retry",
  input: reports.extend({ unavailable: z.int() }),
  output: z.object({ available: results, retried: z.array(z.string().nullable()), completed: results }),
}
export const pdf = {
  name: "Read a downloaded archive PDF",
  input: chosen, output: z.string(),
}
export const review = {
  name: "View QA history for a completion",
  input: chosen.extend({ reviews: z.array(z.object({ status: z.string(), comment: z.string() })) }),
  output: z.object({ status: z.string(), comments: results }),
}
