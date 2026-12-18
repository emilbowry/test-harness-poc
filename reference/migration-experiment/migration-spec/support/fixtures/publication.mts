import type { Publication } from "../contracts/publication.mts"
import { digest, png } from "./media.mts"

function image(value: number) {
  const [declared, picture] = png(value)
  return { declared, picture }
}

export function* photos() {
  for (const [index, project] of ["line-8", "network-2"].entries()) {
    const { picture, declared } = image(41 + index)
    yield { input: { project, picture, declared }, valid: true }
    for (const changed of [digest("other"), declared.slice(1) + declared[0]]) {
      yield { input: { project, picture, declared: changed }, valid: false }
    }
  }
}

export function* revisions() {
  for (const [dispatchKind, asset] of [["Vehicle", "ferry"], ["Station", "boiler"]] as const) {
    for (const view of ["Near", "Far"]) {
      const media = [image(40)]
      const revisions = [1, 2].map(count => ["cover", "housing"].slice(0, count).map(id => ({
        id: id + "-alignment", baseline: { text: "Alignment of " + id, targetEntityId: id },
        guidance: "Apply revision " + count, referenceDigests: media.map(photo => photo.declared),
      })))
      const input: Publication = { project: "line-8", group: "assembly-" + dispatchKind, media, dispatchKind, asset, sibling: asset + "-other",
        branch: "branch-a", otherBranch: "branch-b", view, otherView: view === "Near" ? "Far" : "Near", revisions }
      yield { input }
    }
  }
}

export function* references() {
  for (const { input } of revisions()) for (const count of [0, 1, 3, 8]) {
    const media = Array.from({ length: count }, (_, index) => image(11 + index))
    const items = ["housing", "cover"].map((part, index) => ({
      id: part + "-check", baseline: { text: "Inspect " + part, ...index === 0 && { targetEntityId: part } },
      guidance: "Compare " + part + " with drawing", referenceDigests: media.map(photo => photo.declared),
    }))
    yield { input: { ...input, media, revisions: [items] } }
  }
}
