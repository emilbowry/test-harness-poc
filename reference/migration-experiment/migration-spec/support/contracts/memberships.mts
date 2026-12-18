import { z } from "zod"

export const grant = z.object({ subject: z.string(), tenant: z.string(), roles: z.array(z.string()) })
export type Grant = z.infer<typeof grant>
export const user = z.object({
  issuer: z.string(), subject: z.string(), email: z.string(), displayName: z.string(),
  authority: z.object({ kind: z.literal("tenant"), memberships: z.array(grant) }),
})
export type User = z.infer<typeof user>

export const readGrant = {
  name: "decode project membership",
  input: grant,
  output: z.discriminatedUnion("accepted", [
    z.object({ accepted: z.literal(false) }),
    z.object({ accepted: z.literal(true), grant }),
  ]),
}
export const readAccount = {
  name: "decode tenant account",
  input: user,
  output: z.array(grant),
}
