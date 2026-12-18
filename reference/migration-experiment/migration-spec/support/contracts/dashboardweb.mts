import { z } from "zod"
import { workspace } from "./admin.mts"
import { report } from "./reportdata.mts"

const member = z.object({ subject: z.string(), email: z.string(), displayName: z.string() })
const panel = workspace.extend({ report, participants: z.array(member).nonempty() })
export type Panel = z.infer<typeof panel>
const action = z.enum(["evict", "close"])
const command = z.object({ project: z.string(), workflow: z.number(), action: z.string() })
export const recovery = {
  name: "Recover interrupted eviction",
  input: panel.extend({ interruption: z.enum(["unavailable", "changed"]), replacement: member }),
  output: z.object({ attempts: z.array(command), successDuringInterruption: z.boolean(),
    before: z.array(z.string()), reconciled: z.array(z.string()), after: z.array(z.string()) }),
}
export const details = {
  name: "Active inspection detail through settlement",
  input: panel,
  output: z.object({ before: z.array(z.string()), participants: z.array(z.string()),
    after: z.array(z.string()), remaining: z.array(z.string()), canManage: z.boolean() }),
}
export const confirmation = {
  name: "Confirm cohort administration",
  input: panel.extend({ action }),
  output: z.object({ before: z.array(command), cancelled: z.array(command), sent: z.array(command) }),
}
const collection = workspace.extend({ report })
const selected = collection.extend({ selected: z.number().int().nonnegative() })
export const history = {
  name: "Prior inspections in an archived report",
  input: selected,
  output: z.object({ count: z.number(), links: z.array(z.object({
    cycleIndex: z.number(), completed: z.string(), photos: z.array(z.string()),
  })) }),
}
export const activeRepeats = {
  name: "Repeats in active workflows",
  input: collection,
  output: z.array(z.object({ label: z.string(), count: z.number() })),
}
export const ranking = {
  name: "Rank recurring defects within a selection",
  input: collection.extend({ excluded: z.string() }),
  output: z.array(z.object({ asset: z.string(), defect: z.string(), count: z.number() })),
}
