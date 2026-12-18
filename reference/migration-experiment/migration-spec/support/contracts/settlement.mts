import { z } from "zod"
import { workspace } from "./admin.mts"
import { report } from "./reportdata.mts"

const setup = z.object({
  workflow: z.string(), project: z.string(), asset: z.string(), label: z.string(), stages: z.array(z.string()),
  operator: z.string(), opened: z.string(), worked: z.string(), saved: z.string(),
})
export const administer = {
  name: "Manage a checked-out inspection",
  input: setup.extend({ workspace, report, action: z.enum(["member", "evict", "close"]), members: z.array(z.string()).nonempty(),
    revoked: z.string(), evidence: z.string() }),
  output: z.object({ before: z.array(z.string()), after: z.array(z.string()).nullable(),
    accepted: z.boolean(), visibleBefore: z.array(z.string()), archived: z.boolean(), saved: z.array(z.string()) }),
}
export const handoff = {
  name: "Settle a stage and reopen its durable notifications",
  input: setup.extend({ closing: z.number(), decisions: z.array(z.enum(["advance", "return"])) }),
  output: z.array(z.object({ projectId: z.string(), workflowId: z.string(), assetLabel: z.string(),
    targetPhase: z.string(), targetRoleIndex: z.number(), openItemCount: z.number() })),
}
export type Setup = z.infer<typeof setup>
