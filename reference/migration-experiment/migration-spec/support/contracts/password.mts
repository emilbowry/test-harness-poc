import { z } from "zod"

export const firstPassword = {
  name: "Web Admin first password",
  input: z.object({
    identifier: z.string(), temporary: z.string(), replacement: z.string(),
    principal: z.string(), ticket: z.string(), field: z.enum(["USERNAME", "USER_ID_FOR_SRP"]),
    claims: z.object({ name: z.string().optional(), preferred_username: z.string().optional(), email: z.string().optional() }),
    reloads: z.int().nonnegative(),
    action: z.enum(["submit", "display", "continue", "protected", "abandon", "otherTab", "absent", "expired"]),
  }),
  output: z.object({
    signIns: z.array(z.string()),
    submissions: z.array(z.object({ principal: z.string().nullable(), ticket: z.string().nullable(), password: z.string().nullable() })),
    confirmation: z.string().nullable(), loginReady: z.boolean(), resumable: z.boolean(),
    protectedRequests: z.array(z.string()),
  }),
}
export type Journey = z.infer<typeof firstPassword.input>
