import { z } from "zod"
import { workspace } from "./admin.mts"
import { grant } from "./memberships.mts"

export const patch = z.object({
  project: z.string(), subject: z.string(), roles: z.array(z.string()),
  original: z.array(z.string()).optional(),
})
export const edit = {
  name: "Web Admin change roles",
  input: workspace.extend({ target: grant, toggle: z.string() }),
  output: z.object({ selected: z.array(z.string()), canSave: z.boolean(), writes: z.array(patch) }),
}
