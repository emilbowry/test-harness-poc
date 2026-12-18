import { z } from "zod"
import { workspace } from "./admin.mts"

const draft = z.object({
  email: z.string(), username: z.string(), roles: z.array(z.string()), canSend: z.boolean(),
})
export const invitation = {
  name: "Web Admin invitation",
  input: workspace.extend({
    email: z.string(), username: z.string(), selection: z.array(z.string()),
    action: z.enum(["empty", "send", "username", "change", "same", "retain-name", "outage", "cold", "retained", "reject", "limit", "invalid"]), project: z.string(), other: z.string(),
  }),
  output: z.object({
    opened: draft, initial: draft, chosen: draft, during: draft.nullable(), after: draft.nullable(),
    emptyPosts: z.int(), failedReads: z.int(), postCountDuringFailure: z.int(),
    posts: z.array(z.object({
      project: z.string(), email: z.string(), username: z.string().optional(), roles: z.array(z.string()),
    })),
  }),
}
export type Invitation = z.infer<typeof invitation.input>
