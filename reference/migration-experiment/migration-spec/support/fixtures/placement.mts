import type { Drag, Pick, Scene } from "../contracts/placement.mts"

const origin = { x: 0.06, y: 0.09, z: 0.25 }
const far = { x: 0.91, y: 0.94, z: 0.72 }
const finish = { x: 0.52, y: 0.85, z: 0 }
const traces = [
  [finish, { x: 0.98, y: 0.06, z: 0 }],
  [{ x: 0.2, y: 0.43, z: 0 }, { x: 0, y: 1, z: 0 }],
  [{ x: 1, y: 0, z: 0 }],
]
function plant(): Scene {
  return {
    project: "north", asset: "carriage", worker: "inspector-7", opening: "2026-11-15T09:00:00Z",
    categories: [
      { name: "Surface", options: ["Scratch", "Dent"] },
      { name: "Mounting", options: ["Missing", "Loose"] },
    ],
    findings: [],
  }
}
export function populated(): Scene {
  const scene = plant()
  scene.findings = [
    { id: "scrape", entry: "Scratch", point: origin, note: "Track side", severity: "medium", createdAt: "2026-11-15T09:01:00Z" },
    { id: "bump", entry: "Dent", point: far, note: "Near corner", severity: "high", createdAt: "2026-11-15T09:03:00Z" },
    { id: "fastener", entry: "Loose", point: finish, note: "Check torque", severity: "low", createdAt: "2026-11-15T09:05:00Z" },
  ]
  return scene
}

function* moves(existing: boolean) {
  for (const [index, trace] of traces.entries()) {
    const scene = existing ? populated() : plant()
    const saved = scene.findings[index]
    const catalogue = [saved?.entry ?? (index % 2 ? "Loose" : "Dent")]
    const input: Drag = {
      scene, draft: {
        note: "Recheck face " + index + " after closing", point: saved?.point ?? (index === 0 ? origin : far),
        catalogue, severity: index % 2 ? "low" : "high", pictures: index % 2 ? [[21, 65, 34]] : [[1, 3, 6], [4, 1, 5]],
      },
      trace, ...saved && { saved: saved.id },
    }
    yield { input }
  }
}
export function* newFindings() { yield* moves(false) }
export function* cancelledPreviews() {
  yield* moves(false)
  yield* moves(true)
}
export function* countedFindings() {
  for (const { input: { scene, draft } } of moves(false)) {
    for (const count of [1, 4]) yield { input: { scene, draft, count } }
  }
}
export function* savedFindings() {
  for (const { input } of moves(true)) {
    if (input.saved === undefined) throw new Error("Missing saved finding")
    yield { input: { ...input, saved: input.saved } }
  }
}
export function* filteredPins() {
  for (const [selected, visible] of [["scrape", "bump"], ["bump", "scrape"], ["fastener", "scrape"]] as const) {
    const input: Pick = { scene: populated(), selected, visible }
    yield { input }
  }
}
export function* interruptedPins() {
  for (const { input } of filteredPins()) for (const focus of ["otherRow", "filter"] as const) {
    yield { input: { ...input, focus } }
  }
}
export function* partialFilters() {
  const scene = populated()
  for (const category of scene.categories) for (const reverse of [true, false]) {
    yield { input: { scene, category: category.name, reverse } }
  }
}
