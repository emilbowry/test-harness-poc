import { z } from "zod"

const account = z.object({
  subject: z.string(), project: z.string(), stages: z.array(z.int().nonnegative()).nonempty(),
  administrator: z.boolean(), selected: z.int().nonnegative(), workflow: z.string(),
})
export type Worker = z.infer<typeof account>
const credentials = z.object({ identifier: z.string(), replacement: z.string(), temporary: z.string() })
const scope = z.object({ project: z.string(), stage: z.number() })
export const choices = {
  name: "Worker workspace choices",
  input: account,
  output: z.array(z.object({ offered: scope, opened: scope.optional(), label: z.string() })),
}
const localWork = z.object({ role: z.int(), pending: z.array(z.string()), evidence: z.string().optional(),
  store: z.string().min(1), key: z.string().min(1), lease: z.string().min(1) })
export const isolation = {
  name: "Change Worker role in one project",
  input: account.extend({ next: z.int(), photo: z.string() }),
  output: z.object({ first: localWork, second: localWork, reopened: localWork }),
}
export const requests = {
  name: "Worker and account requests",
  input: account.extend({ operations: z.array(z.enum(["fork", "prefix", "signOff", "photo", "sync", "observe", "renew", "request", "history"])) }),
  output: z.object({ project: z.array(z.string().nullable()), discovery: z.array(z.string().nullable()) }),
}
export const recovery = {
  name: "Reset password by username",
  input: credentials.pick({ identifier: true, replacement: true }).extend({ code: z.string(), retry: z.boolean() }),
  output: z.object({ requests: z.array(z.string()), attempts: z.array(z.object({
    identifier: z.string(), code: z.string(), password: z.string(),
  })), completed: z.boolean() }),
}
export const byline = {
  name: "Contribution author shown to a Worker",
  input: account.extend({ directory: z.record(z.string(), z.string()), author: z.string(), witness: z.string(), date: z.string() }),
  output: z.array(z.string()),
}
export const noWorker = {
  name: "Sign in without Worker grants",
  input: z.object({ subject: z.string(), project: z.string() }),
  output: z.object({ unassigned: z.string().optional(), administrator: z.string().optional() }),
}
export const foreground = {
  name: "Foreground grant validation",
  input: account.extend({
    result: z.enum(["changed", "http", "network", "renewal"]),
    remaining: z.array(z.number()), status: z.number(), draft: z.string(), elapsedSeconds: z.number(),
  }),
  output: z.object({ checked: z.boolean(), signedOut: z.boolean(), explanation: z.string().optional(),
    active: scope.optional(), sameWorker: z.boolean(), dirty: z.boolean(), notes: z.string().optional(),
    choices: z.array(scope) }),
}
export const acquisition = {
  name: "Acquire delayed grants",
  input: account.extend({ credentials, operation: z.enum(["signIn", "firstPassword", "restore"]),
    delayMs: z.number(), restoreLimitMs: z.number() }),
  output: z.object({ requested: z.boolean(), opened: z.boolean(), interrupted: z.boolean() }),
}

const grantRequest = z.object({
  requested: z.boolean(), opened: z.boolean(), timeout: z.number().optional(),
})
export const grantDurations = {
  name: "Worker grant request durations",
  input: account.extend({ credentials }),
  output: z.object({
    normalTimeout: z.number(), defaultTimeout: z.number(),
    restore: grantRequest, signIn: grantRequest, firstPassword: grantRequest,
  }),
}
