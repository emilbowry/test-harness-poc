import { z } from "zod"
export const planning = {
  name: "Release plan",
  input: z.object({ surface: z.string(), environment: z.string(), endpoint: z.string(), current: z.boolean() }),
  output: z.object({ accepted: z.boolean(), available: z.array(z.string()), commands: z.array(z.string()), ran: z.boolean() }),
}
export const localState = {
  name: "Checkout state",
  input: z.object({ placement: z.enum(["external", "inside", "linked"]), nested: z.boolean() }),
  output: z.object({ accepted: z.boolean(), createdInside: z.boolean(),
    states: z.array(z.object({ cache: z.string(), checkout: z.string(), created: z.boolean() })) }),
}
