import { z } from "zod"

// A cycle is identified by the selected route and its opening, independently
// of whether a current snapshot or a completed archive describes it.
export const finding = z.object({
  id: z.string(), label: z.string(), kind: z.string(),
  severity: z.enum(["low", "medium", "high"]),
  position: z.tuple([z.number(), z.number(), z.number()]).nullable(),
  note: z.string(), photos: z.array(z.string()),
  history: z.array(z.enum(["fail", "repair", "pass"])),
})
export const cycle = z.object({
  branch: z.string(), asset: z.string(), view: z.string(),
  opened: z.string(), completed: z.string().nullable(), phase: z.number().int().nonnegative(),
  source: z.enum(["archive", "cold", "both"]), findings: z.array(finding),
})
export const report = z.object({
  routes: z.record(z.string(), z.array(z.object({ id: z.string(), kind: z.string() }))).optional(),
  groupKind: z.string().optional(), dispatchKind: z.string().optional(),
  project: z.string(), branches: z.array(z.string()), assets: z.array(z.string()), views: z.array(z.string()),
  roles: z.array(z.string()), names: z.record(z.string(), z.string()), cycles: z.array(cycle),
})
export type Report = z.infer<typeof report>
export type Cycle = z.infer<typeof cycle>
export type Finding = z.infer<typeof finding>

export const phaseSheet = {
  name: "Read the phase worksheet of an exported inspection",
  input: report,
  output: z.array(z.string()),
}
export const heading = {
  name: "Read the archive heading for an inspection",
  input: report,
  output: z.string(),
}
