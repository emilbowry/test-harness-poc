import type { z } from "zod"
import { digest, photo } from "./media.mts"
import type { dictate, editPhoto, reopenEvidence } from "../contracts/annotation.mts"

const workspace = {
  issuer: "https://roles.example.test", subject: "inspector-42", project: "works", role: 0,
  workflow: "coach", node: "wheel", savedAt: "2026-02-03T10:00:00.000Z",
}
const photos = [20, 30, 60, 140, 190].map(photo)
const evidence = (capacity: number, count: number) => ({
  ...workspace, capacity, charged: photos.slice(0, count), note: "Inspect the inside edge",
})
export function* cameras() {
  for (const [capacity, count] of [[1, 0], [2, 1], [5, 2]] as const) {
    yield { input: { ...evidence(capacity, count), camera: true } }
  }
}
function* markings(operation: z.infer<typeof editPhoto.input>["operation"]) {
  for (const [width, height] of [[180, 144], [120, 180]] as const) {
    for (const stroke of [0.3, 0.6]) {
      yield { input: { ...evidence(4, 2), operation, width, height, stroke, shade: 200 } }
    }
  }
}
export function confirmed() { return markings("confirm") }
export function cancelled() { return markings("cancel") }
export function* allowances() {
  for (const count of [1, 2]) for (const remaining of [0, 1, 2]) {
    const input: z.infer<typeof reopenEvidence.input> = {
      ...evidence(count + remaining, count), incoming: photos.slice(count, count + remaining + 1),
    }
    yield { input }
  }
}

function* notes() {
  for (const [quantity, severity] of [[1, "low"], [3, "high"]] as const) {
    const fields = { quantity, severity, selections: ["wheel", "rim"], photos: photos.slice(0, quantity > 1 ? 2 : 1) }
    yield { ...workspace, fields, typed: "Surface inspected (" + quantity + ")" }
  }
}
export function* transcripts() {
  for (const base of notes()) for (const final of ["Secure the loose clip.", "No oil on the bush"]) {
    for (const partials of [[], [final.slice(0, 4), final], ["A provisional phrase", final, final]]) {
      const input: z.infer<typeof dictate.input> = { ...base, partials, final }
      yield { input }
    }
  }
}

// A one-stage local inspection, admitted through the offline Worker interface.
function inspection() {
  const { workflow, node, savedAt, subject } = workspace
  const configurationId = digest(workflow)
  const nodes = [workflow, node].map(id => ({ node: id, meta_data: { severity: "low", location: "n/a", views: [] } }))
  const relations = [{ parent: workflow, child: node }]
  const datums = [{ id: "visit", note: null, photos: [], createdAt: savedAt, createdBy: subject, delta: 0, witness: "dispatcher" }]
  const holdings = [{ node: workflow, datum: "visit" }]
  const configuration = {
    configuration_id: configurationId, roles: ["inspect"], capabilities: [], views: [], kinds: ["Coach"],
    semanticNames: [], dispatchKind: "Coach", workerAccountCaps: [], photosPerWorkerPerEntity: 4,
    entryViewDomains: [[]],
    entities: [
      { id: "coach-kind", category: "type", kind: "Coach", children: [] },
      { id: workflow, category: "term", kind: "Coach", typeId: "coach-kind",
        children: [{ childKind: "Coach", ordered: false, members: [{ id: node }] }] },
      { id: node, category: "term", kind: "Coach", typeId: "coach-kind", children: [] },
    ],
  }
  return {
    acquisition: JSON.stringify({ configuration, workflow: { workflow_id: workflow, configuration_id: configurationId,
      nodes, entity_tree: relations, datums, holdings, members: [] } }),
    prefix: JSON.stringify({ cut: workflow, configurationId, nodes, relations, datums, holdings }),
  }
}
export function* corrections() {
  for (const base of notes()) for (const partials of [[], ["Pin present"], ["Pin missing", "Pin present"]]) {
    yield { input: { ...base, ...inspection(), partials, final: "Pin still missing" } }
  }
}
export function* denials() {
  for (const base of notes()) for (const issue of ["speech", "microphone", "unavailable", "offline"] as const) {
    yield { input: { ...base, issue } }
  }
}
export function* departures() {
  for (const base of notes()) for (const interim of ["", "Needs replacement"]) {
    yield { input: { ...base, interim, next: "A different finding", late: "Needs a replacement seal" } }
  }
}
