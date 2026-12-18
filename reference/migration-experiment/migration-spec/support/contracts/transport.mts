import { z } from "zod"

export const transport = {
  name: "web request authority",
  input: z.object({
    shell: z.enum(["admin", "operations"]), base: z.string(), destination: z.string(),
    authenticated: z.boolean(), challenge: z.boolean(), priorRole: z.string().nullable(),
  }),
  output: z.array(z.object({ url: z.string(), role: z.string().nullable(), authenticated: z.boolean() })),
}
export type RequestCase = z.infer<typeof transport.input>
