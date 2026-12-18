import type { z } from "zod"
import type { Hierarchy, Inspection, move } from "../contracts/localdata.mts"

const initial: Inspection = {
  project: "fleet", unit: "dispatch-yard", subject: "inspector-a", current: "pump-3",
  assets: ["pump-5", "pump-3", "pump-12", "pump-4", "pump-1"],
  dispatchKind: "Pump", view: "Inside", opening: "2026-08-16T06:00:00.000Z",
}

const current = { createdAt: "2026-08-16T06:02:00.000Z", witnessed: false }
const earlier = { createdAt: "2026-08-15T14:30:00.000Z", witnessed: false }
const publicNote = { createdAt: "2026-08-16T06:01:00.000Z", witnessed: true }
const movable: z.infer<typeof move.input> = {
  ...initial, catalogue: false, holdings: [current], item: "saved-gasket",
  initial: [0.375, 0.625, 0.125], x: 0.15, y: 0.86,
}

export function* positions() {
  for (const value of [0, 0.375, 1]) {
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.68, 0.19]] as const) {
      const input: z.infer<typeof move.input> = { ...movable, initial: [0.25, 0.5, value], x, y }
      yield { input }
    }
  }
}
export function* outsideSurface() {
  for (const bad of [-Number.EPSILON, 1 + Number.EPSILON, -5, 12, "Infinity", "-Infinity", "NaN"] as const) {
    yield { input: { ...movable, x: bad } }
    yield { input: { ...movable, y: bad } }
  }
}
export function* protectedHoldings() {
  yield { input: { ...movable, catalogue: true, item: "catalogued-gasket" } }
  for (const protectedDatum of [earlier, publicNote]) {
    for (const holdings of [[protectedDatum], [protectedDatum, current], [current, protectedDatum]]) {
      const previousOpening = protectedDatum === earlier ? "2026-08-15T06:00:00.000Z" : undefined
      yield { input: { ...movable, holdings, previousOpening } }
    }
  }
}

type Level = Hierarchy["findings"][number]["path"][number]
const level = (kind: string, key: string, label: string | null): Level => ({ kind, key, label })
const scope = (first: string, last: string, displayNames: Record<string, string>): Hierarchy => {
  const outer = [level(first, "fore", "Front"), level(first, "aft", "Rear")]
  const middle = [level("Assembly", "frame", "Frame"), level("Assembly", "seal", "Seal")]
  const inner = [level(last, "dent", "Dent"), level(last, "warp", "Warp")]
  const paths = outer.flatMap(a => middle.flatMap(b => inner.map(c => [a, b, c])))
  return {
    ...initial, displayNames, additionalPaths: [], selections: [],
    findings: paths.map((path, i) => ({ path, id: "finding-" + i, createdAt: instant(i) })),
  }
}
const instant = (offset: number) => new Date(Date.parse(initial.opening) + 60000 * (1 + offset)).toISOString()

export function* middleSelections() {
  const surface = scope("Area", "Fault", {})
  for (const value of ["Frame", "Seal"]) {
    const selection = { depth: 2, kind: "Assembly", values: [value] }
    yield { input: { ...surface, selections: [selection] } }
  }
}
export function* repeatedKinds() {
  const surface = scope("Section", "Section", {})
  for (const first of ["Front", "Rear"]) for (const last of ["Dent", "Warp"]) {
    const outer = { depth: 1, kind: "Section", values: [first] }
    const inner = { depth: 3, kind: "Section", values: [last] }
    for (const selections of [[outer], [inner], [outer, inner]]) {
      yield { input: { ...surface, selections } }
    }
  }
}
export function* namedLevels() {
  for (const label of ["Location", "Mounting assembly"]) {
    yield { input: scope("Area", "Fault", { Area: "Zone", Assembly: label, Fault: "Indication" }) }
  }
}
export function* ambiguousLevels() {
  const surface = scope("Area", "Fault", {})
  const prefix = surface.findings[0]!.path.slice(0, 2)
  const ambiguous = { id: "unlabelled", createdAt: instant(9),
    path: [...prefix, level("Fault", "unknown-fault", null)] }
  const alternative = [...prefix, level("Condition", "unknown-condition", null)]
  const distinct = { id: "condition", createdAt: instant(10),
    path: [...prefix, level("Condition", "dull", "Dull")] }
  const findings = [...surface.findings, ambiguous, distinct]
  for (const [kind, values] of [["Fault", ["Dent", "Warp"]], ["Condition", ["Dull"]]] as const) {
    const selections = [{ depth: 3, kind, values: [...values] }]
    yield { input: { ...surface, findings, additionalPaths: [alternative], selections }, ambiguousId: ambiguous.id }
  }
}

export function* renamedDispatch() {
  for (const dispatchKind of ["Pressure vessel", "LineSection"]) {
    for (const assets of [initial.assets, initial.assets.toReversed()]) {
      yield { input: { ...initial, dispatchKind, assets } }
    }
  }
}
export function* siblingActivity() {
  for (const { input } of renamedDispatch()) {
    const [one, two, three, four] = input.assets.filter(asset => asset !== input.current)
    for (const advertised of [[one!], [two!, four!]]) {
      const held = advertised.includes(one!) ? [two!] : [one!]
      yield { input: { ...input, advertised, held, closed: [three!] } }
    }
  }
}
export function* siblingSelections() {
  for (const { input } of renamedDispatch()) {
    for (const chosen of [input.assets[0]!, input.assets.at(-1)!]) for (const held of [false, true]) {
      yield { input: { ...input, chosen, held } }
    }
  }
}
