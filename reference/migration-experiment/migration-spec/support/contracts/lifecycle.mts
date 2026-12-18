import { z } from "zod"
export const availability = z.enum(["absent", "creating", "available"])
const observation = z.object({ state: availability, generation: z.string().nullable() })
export const demand = {
  name: "Cold cache demand",
  input: z.object({ generation: z.string(), samples: z.array(observation),
    fault: z.enum(["none", "rejected", "conflict"]) }),
  output: z.array(z.object({ pending: z.boolean(), admitted: z.boolean(), operations: z.array(z.string()) })),
}
export const restore = {
  name: "Restore the recorded snapshot",
  input: z.object({ generation: z.string(), pause: z.string(), snapshot: z.string(), available: z.array(z.string()) }),
  output: z.object({ restore: z.array(z.string()), adopted: z.boolean() }),
}
