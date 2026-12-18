import { z } from "zod"

const channel = z.enum(["email", "push"])
const recipient = z.object({
  subject: z.string(), project: z.string(), roles: z.array(z.int().nonnegative()),
  withdrawAfterDiscovery: z.boolean(), channels: z.array(channel),
  email: z.string(), device: z.string(), token: z.string(),
})
const deliveryInput = z.object({
  project: z.string(), stage: z.int().nonnegative(), asset: z.string(), workflow: z.string(),
  generation: z.string(), stageName: z.string(), open: z.int().positive(),
  recipients: z.array(recipient).nonempty(),
  history: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("dispatch") }),
    z.object({ kind: z.literal("retry"), throttle: channel, replays: z.int().positive() }),
    z.object({ kind: z.literal("reject"), reason: z.enum(["BadDeviceToken", "Unregistered"]),
      replacement: z.string().nullable(), nextGeneration: z.string() }),
  ]),
})
const request = z.object({ round: z.int().nonnegative(), channel, destination: z.string(),
  outcome: z.enum(["accepted", "throttled", "invalid"]) })
export const delivery = {
  name: "Deliver a handoff to current Workers",
  input: deliveryInput,
  output: z.object({ requests: z.array(request), registrations: z.record(z.string(), z.string().nullable()) }),
}
export type DeliveryInput = z.infer<typeof deliveryInput>
export type Recipient = z.infer<typeof recipient>
export type DeliveryRequest = z.infer<typeof request>
