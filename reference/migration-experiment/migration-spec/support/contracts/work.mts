import { z } from "zod"
import { history } from "./directory.mts"

const submission = z.object({
  workflow: z.string(), datum: z.string(), author: z.string(), selected: z.array(z.string()),
  createdAt: z.string(), note: z.string(),
})
export const work = {
  name: "submit pending work",
  input: history.extend({ project: z.string(), actions: z.array(submission).nonempty() }),
  output: z.array(z.object({
    status: z.int().nullable(),
    writes: z.array(z.object({
      id: z.string(), author: z.string(), witness: z.string().nullable(), stage: z.int().nullable(),
    })),
    storedWitness: z.string().nullable(),
    identity: z.object({ email: z.string(), role: z.string() }).nullable(),
  })),
}
export type Submission = z.infer<typeof submission>
