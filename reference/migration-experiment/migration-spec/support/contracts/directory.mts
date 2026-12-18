import { z } from "zod"
import { grant, user } from "./memberships.mts"

export const history = z.object({ account: user, previous: z.array(grant) })
export type Directory = z.infer<typeof history>

export const discovery = {
  name: "discover account memberships",
  input: history,
  output: z.object({ status: z.int(), memberships: z.array(grant) }),
}

export const scopedRequest = history.extend({
  project: z.string(), selection: z.array(z.string()),
})

export const administration = {
  name: "read project accounts",
  input: scopedRequest,
  output: z.object({ status: z.int(), members: z.array(grant) }),
}

export const configurationAccess = {
  name: "retrieve published configuration",
  input: history.extend({ project: z.string() }),
  output: z.object({ status: z.int(), root: z.string().nullable() }),
}

export const capacity = {
  name: "allocate Worker seats",
  input: history.extend({
    project: z.string(), applicant: z.string(), stage: z.int(), cap: z.int(),
    occupied: z.array(z.int()), pageSize: z.int().positive(),
  }),
  output: z.object({
    status: z.int(), noStore: z.boolean(), grants: z.array(grant),
    slots: z.array(z.int()), written: z.boolean(), submissions: z.int().nonnegative(),
  }),
}
