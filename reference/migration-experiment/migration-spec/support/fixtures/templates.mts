import { digest, photo } from "./media.mts"
import type { Inspection } from "../contracts/templates.mts"

function* inspections(): Generator<Inspection> {
  for (const [index, area] of ["Inside", "Outside"].entries()) {
    const project = "fleet-" + index
    const author = { issuer: "tenant", subject: "inspector-" + index }
    const publishedAt = "2026-04-05T08:00:00Z"
    const references = ["abrasion", "loose", "misaligned"].map((target, i) => ({
      id: "instruction-" + i, baseline: "Examine the " + ["paint", "fastener", "hinge"][i],
      target, guidance: "Compare with " + area + " drawing " + (i + 3),
      photos: Array.from({ length: i }, (_, j) => photo(10 * i + j + index)),
    }))
    if (index) references.reverse()
    yield { project, unit: "unit-" + index, vehicle: "coach-" + index, sibling: "trailer-" + index,
      area, alternative: index ? "Inside" : "Outside",
      opening: "visit-1", nextOpening: "visit-2",
      openedAt: "2026-04-06T12:00:00Z", observedAt: "2026-04-06T13:00:00Z",
      receipt: { author, versionId: digest("instruction-" + project), publishedAt },
      replacement: { author, versionId: digest("revised-" + project), publishedAt: "2026-04-06T08:10:00Z" },
      references, selected: references[index]!.id, catalogue: references.map(item => item.target),
      evidence: photo(207 + index) }
  }
}
export function* drafts() {
  for (const input of inspections()) {
    yield { input }
    yield { input: { ...input, references: input.references.slice(0, 2) } }
  }
}
export function* retries() {
  for (const input of inspections()) for (const changeInspection of [false, true]) {
    yield { input: { ...input, changeInspection } }
  }
}
export function* cached() {
  for (const input of inspections()) yield { input }
}
const near = { x: 0.12, y: 0.14, z: 0.3 }
const far = { x: 0.88, y: 0.91, z: 0.77 }
export function* observations() {
  for (const input of inspections()) for (const location of [near, far]) {
    yield { input: { ...input, location } }
  }
}
export function* refreshes() {
  for (const input of inspections()) for (const refresh of ["unchanged", "withdrawn", "superseded", "unauthorized"] as const) {
    yield { input: { ...input, location: near, refresh } }
  }
}
export function* marks() {
  for (const input of inspections()) for (const taps of [1, 2, 4]) yield { input: { ...input, taps } }
}
export function* replacements() {
  for (const input of inspections()) for (const change of ["opening", "version"] as const) {
    yield { input: { ...input, change } }
  }
}
export function* filters() {
  for (const input of inspections()) {
    yield { input: { ...input, location: near, visibleCell: 8 } }
    yield { input: { ...input, location: far, visibleCell: 1 } }
  }
}
