import { z } from "zod"

const cycle = z.object({ project: z.string(), workflow: z.string(), completedAt: z.string(), finding: z.string(), datum: z.string() })
const pin = z.object({ node: z.string(), datumId: z.string() })
const comment = z.object({ text: z.string(), pin: pin.nullable(), author: z.object({ subject: z.string() }), createdAt: z.string() })
const summary = z.object({ status: z.string(), version: z.number() })
const snapshot = z.object({ summary, comments: z.array(comment) })
const base = z.object({ past: cycle, current: cycle, reviewers: z.tuple([z.string(), z.string()]), now: z.string() })
export type Cycle = z.infer<typeof cycle>
export type Setup = z.infer<typeof base>
export const repeat = {
  name: "Review before and after a repeat inspection", input: base.extend({ status: z.string() }),
  output: z.object({ before: snapshot, previous: snapshot, latest: snapshot }),
}
export const reviewStatus = {
  name: "Change the status of a completed inspection",
  input: base.extend({ original: z.string(), change: z.string(), includeVersion: z.boolean() }),
  output: z.object({ before: summary, accepted: z.boolean(), after: summary }),
}
export const compete = {
  name: "Two writers using the same review version",
  input: base.extend({ first: z.string().nullable(), changes: z.tuple([z.string(), z.string()]) }),
  output: z.object({ accepted: z.array(z.boolean()), conflicts: z.array(z.boolean()), after: snapshot }),
}
export const annotate = {
  name: "Pin review comments to archived evidence", input: base.extend({ text: z.string(), pin }),
  output: z.object({ accepted: z.boolean(), after: snapshot, evidenceChanged: z.boolean() }),
}
export const lookup = {
  name: "Exact historical archive", input: base.extend({ requested: cycle, hasCurrent: z.boolean() }),
  output: cycle.nullable(),
}
