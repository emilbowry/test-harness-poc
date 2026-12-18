import type { z } from "zod"
import type { foreground, Worker } from "../contracts/session.mts"
import { people, projects } from "./memberships.mts"

function* crews(): Generator<Worker> {
  for (const [index, subject] of people.entries()) {
    const stages = [[0, 2], [11, 1, 0], [3, 5, 9, 1]][index]!
    yield { subject, project: projects[index]!, stages, selected: stages[index]!,
      administrator: index !== 1, workflow: "enclosure-" + index }
  }
}
export function* selections() {
  for (const item of crews()) {
    yield { input: item }
    yield { input: { ...item, stages: item.stages.toReversed(), administrator: !item.administrator } }
  }
}
export function* switches() {
  for (const person of crews()) for (const next of person.stages) {
    if (next !== person.selected) yield { input: { ...person, next, photo: Buffer.from("Inspection " + person.workflow).toString("base64") } }
  }
}
export function* transports() {
  const operations = ["fork", "prefix", "sync", "photo", "signOff", "observe", "renew", "request", "history"] as const
  for (const person of crews()) for (const selected of person.stages) {
    yield { input: { ...person, selected, operations: [...operations] } }
  }
}

const credentials = [
  { identifier: "north.21", replacement: "Revised-7Sea!", temporary: "Temporary-8Key!" },
  { identifier: "Larch_690", replacement: "Pine%%4Amber", temporary: "Verdant-42!" },
]
export function* codes() {
  for (const [index, { identifier, replacement }] of credentials.entries()) for (const retry of [true, false]) {
    yield { input: { identifier, replacement, code: String(170218 + index), retry } }
  }
}

export function* contributors() {
  for (const worker of crews()) {
    const directory: Record<string, string> = { "member-81": "WestGate_2", "member-06": "east-desk@example.test" }
    for (const author of Object.keys(directory)) yield { input: {
      ...worker, directory, author, witness: "historical@example.test (worker:2)", date: "2026-10-02T10:32:11Z",
    } }
  }
}
export function* unsupported() {
  for (const { subject, project } of crews()) yield { input: { subject, project } }
}

function initial(worker: Worker): z.infer<typeof foreground.input> {
  return { ...worker, result: "changed", status: 200, draft: "Pending note for " + worker.workflow,
    remaining: worker.stages.filter(index => index !== worker.selected), elapsedSeconds: 60 }
}
export function* revoked() {
  for (const worker of crews()) yield { input: initial(worker) }
}
export function* interrupted() {
  for (const worker of crews()) for (const status of [429, 503, 0]) {
    const input = initial(worker)
    input.status = status
    input.result = status === 0 ? "network" : "http"
    input.elapsedSeconds = status === 503 ? 48 * 3600 - 1 : 25
    yield { input }
  }
}
export function* denied() {
  for (const worker of crews()) for (const status of [401, 403, 400]) {
    const input = initial(worker)
    input.status = status
    input.result = status === 400 ? "renewal" : "http"
    yield { input }
  }
}
export function* delayed() {
  for (const [index, worker] of [...crews()].slice(0, 2).entries()) {
    for (const operation of ["restore", "signIn", "firstPassword"] as const) for (const delayMs of [0, 390]) {
      yield { input: { ...worker, operation, delayMs, restoreLimitMs: 160, credentials: credentials[index]! } }
    }
  }
}

export function* grantAccounts() {
  for (const [index, worker] of [...crews()].slice(0, credentials.length).entries()) {
    yield { input: { ...worker, credentials: credentials[index]! } }
  }
}
