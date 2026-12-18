import { z } from "zod"
import { grant, user } from "./memberships.mts"

export const workspace = z.object({
  account: user, password: z.string(), previous: z.string().nullable(),
  projects: z.record(z.string(), z.string()),
  stages: z.array(z.object({ index: z.int(), label: z.string(), cap: z.int() })),
  roster: z.array(grant),
})
export type Workspace = z.infer<typeof workspace>

export const availableProjects = {
  name: "Web Admin project choices",
  input: workspace,
  output: z.object({
    offered: z.array(z.string()), selected: z.array(z.string()), invitation: z.array(z.string()),
    reports: z.array(z.string()), opened: z.array(z.string()),
  }),
}

export const recheck = {
  name: "recheck project access",
  input: workspace.extend({ initial: z.enum(["forbidden", "empty", "worker"]) }),
  output: z.object({
    denied: z.boolean(), signIns: z.array(z.string()), before: z.int(), after: z.int(),
    admitted: z.boolean(), projects: z.array(z.string()),
  }),
}

export const adminTraffic = {
  name: "administrative requests",
  input: workspace.extend({ retry: z.enum(["none", "project", "discovery"]) }),
  output: z.array(z.object({ path: z.string(), role: z.string().nullable(), authenticated: z.boolean() })),
}
