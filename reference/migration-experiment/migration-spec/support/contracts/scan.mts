import { z } from "zod"

const candidate = z.object({
  id: z.string(), name: z.string(), nominal: z.string(), aliases: z.array(z.string()),
})
export type Candidate = z.infer<typeof candidate>

export const scan = {
  name: "identify eligible markings",
  input: z.object({ candidates: z.array(candidate), observations: z.array(z.string()) }),
  output: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("noMatch") }),
    z.object({ kind: z.literal("unique"), id: z.string() }),
    z.object({ kind: z.literal("ambiguous"), ids: z.array(z.string()) }),
  ]),
}
