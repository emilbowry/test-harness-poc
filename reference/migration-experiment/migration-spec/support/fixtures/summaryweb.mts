import type { Cycle, Finding, Report } from "../contracts/reportdata.mts"
import type { Query } from "../contracts/summaryweb.mts"
import { workspace } from "./admin.mts"
import { administrator, people } from "./memberships.mts"
import { defect, inspection, reportData } from "./reportdata.mts"

const author = workspace(people[1]!, [[administrator]])
const project = author.account.authority.memberships[0]!.tenant
const projectLabel = "Riverside fleet"
const query = (cycles: Cycle[], overrides: Partial<Report> = {}, includeOpen = false): Query => ({
  ...author, includeOpen,
  report: reportData({ ...overrides, project, cycles, names: { [project]: projectLabel, ...overrides.names } }),
})
const vehicles = reportData().assets
const sides = reportData().views
const severity = ["medium", "low", "high", "high"] as const
const snags = (count: number) => Array.from({ length: count }, (_, i) =>
  defect({ id: "issue-" + i, label: "Fault " + (i + 1), severity: severity[i % severity.length]! }))
function archive(day: number, asset: string, count: number, options: Partial<Cycle> = {}) {
  const date = "2026-09-" + String(day).padStart(2, "0")
  return inspection({ opened: date + "T08:00:00.000Z", completed: date + "T14:00:00.000Z", asset,
    findings: snags(count), ...options })
}
function current(day: number, asset: string, count: number, phase = 1) {
  return archive(day, asset, count, { source: "cold", completed: null, phase })
}

export function* repeatedCycles() {
  for (const asset of vehicles.slice(0, 2)) {
    const prior = archive(10, asset, 2)
    const pending = current(10, asset, 2)
    const next = current(13, asset, 3)
    yield { input: query([prior, pending], {}, true) }
    yield { input: query([pending, prior], {}, true) }
    yield { input: query([prior, next], {}, true) }
  }
}
type Routes = NonNullable<Report["routes"]>
function* selections(routes: Routes, includeFleet: boolean) {
  const paths = Object.keys(routes)
  for (const surface of ["summary", "dashboard"] as const) {
    const asset = vehicles[0]!
    const inspections = paths.map(branch => ({ branch, asset }))
    inspections.push({ branch: paths[0]!, asset: vehicles[1]! })
    if (surface === "summary") inspections.push({ branch: paths[0]!, asset })
    const cycles = inspections.map(({ branch, asset }, i) => {
      const fields = { branch, view: "Marked-" + (i + 1) }
      return surface === "dashboard" ? { ...current(10 + i, asset, i + 1), ...fields }
        : archive(10 + i, asset, i + 1, fields)
    })
    const base = query(cycles, { branches: paths, routes })
    if (includeFleet) {
      for (const fleet of paths) yield { input: { ...base, surface, asset, fleet } }
    } else yield { input: { ...base, surface, asset, fleet: undefined } }
  }
}
export function* intermediateProjects() {
  yield* selections({ direct: [], north: [{ id: "North", kind: "Subproject" }],
    nested: [{ id: "South", kind: "Subproject" }, { id: "Meadow", kind: "Sub-Project" }] }, false)
}
export function* separateFleets() {
  for (const fleets of [["East", "West"], ['A > B', 'A "B" \\ C']]) {
    yield* selections(Object.fromEntries(fleets.map(id => [id, [{ id, kind: "Fleet" }]])), true)
  }
}
export function* dates() {
  const cycles = [11, 9, 13, 10, 12].map(day => archive(day, vehicles[0]!, day - 8))
  for (const [first, last] of [[10, 12], [11, 11], [11, 12]] as const) {
    const interval = { from: "2026-09-" + first, to: "2026-09-" + last }
    yield { input: { ...query(cycles), interval } }
  }
}
export function* workloads() {
  for (const [finished, outstanding] of [[1, 2], [2, 1], [3, 2]] as const) {
    const complete = Array.from({ length: finished }, (_, i) => archive(3 + i, vehicles[i]!, i + 3))
    const open = Array.from({ length: outstanding }, (_, i) => current(15 + i, vehicles[i]!, 4 - i, i + 1))
    yield { input: query([...complete, ...open], {}, true) }
  }
}
export function* calendarGroups() {
  const cycles = [archive(15, vehicles[0]!, 2), archive(13, vehicles[1]!, 4),
    archive(14, vehicles[1]!, 1), archive(13, vehicles[2]!, 3)]
  for (const ordered of [cycles, cycles.toReversed()]) yield { input: query(ordered) }
}
export function* assetBurden() {
  for (const [leader, other] of [[vehicles[0]!, vehicles[1]!], [vehicles[1]!, vehicles[0]!]]) {
    const cycles = [archive(9, other!, 2), archive(10, leader!, 1), archive(11, leader!, 3)]
    yield { input: query(cycles) }
  }
}
export function* categoryMixes() {
  const categories = ["Seal", "Fastener", "Finish"]
  for (const offset of [0, 1]) {
    const cycles = vehicles.map((asset, i) => archive(12, asset, 0, {
      findings: categories.map((label, j) => defect({ id: label.toLowerCase(), label,
        severity: severity[(j * 2 + i + offset) % severity.length]! })),
    }))
    yield { input: query(cycles) }
  }
}
export function* sidesByAsset() {
  for (const order of [sides, sides.toReversed()]) {
    yield { input: query(order.map((view, i) => archive(8, vehicles[1]!, 1 + i * 3, { view }))) }
  }
}
export function* verificationJourneys() {
  const timelines: Finding["history"][] = [["fail", "repair", "pass"],
    ["fail", "repair", "fail", "repair", "pass"]]
  for (const history of timelines) {
    const bounced = defect({ id: "seal", label: "Seal", history })
    const firstTime = defect({ id: "paint", label: "Finish", history: ["pass"] })
    yield { input: query([archive(17, vehicles[0]!, 0, { findings: [bounced] }),
      archive(18, vehicles[1]!, 0, { findings: [firstTime] })]) }
  }
}
export function* surfaces() {
  for (const margin of [0, 0.01]) {
    const positions: Finding["position"][] = [
      [margin, margin, 0], [1 - margin, 1 - margin, 0], null, [margin, margin, 0], null,
    ]
    const findings = snags(positions.length).map((finding, i) => ({ ...finding, position: positions[i]! }))
    yield { input: query([archive(7, vehicles[0]!, 0, { findings })]) }
  }
}
export function* carSequences() {
  const cycles = vehicles.map((asset, i) => archive(8, asset, [2, 4, 1][i]!))
  for (const assets of [vehicles, vehicles.toReversed()]) {
    yield { input: query([cycles[1]!, cycles[0]!, cycles[2]!], { assets }) }
  }
}
export function* spreadsheetLabels() {
  for (const label of ["=1+2", "+17", "-3+4", "@fleet"]) {
    yield { input: query([archive(7, vehicles[0]!, 2)], { names: { [project]: label } }), label }
  }
}
export function* longReports() {
  for (const size of [16, 28]) {
    const assets = Array.from({ length: size }, (_, i) => "Carriage-" + (i + 1))
    const cycles = assets.map((asset, i) => archive(1 + i % 26, asset, 2 + i % 5, { view: sides[i % sides.length]! }))
    yield { input: query(cycles, { assets }), projectLabel }
  }
}
export function* renamedPhases() {
  const roles = reportData().roles
  for (const stage of [1, 2]) {
    const names = { [roles[stage]!]: stage === 1 ? "Rectification desk" : "Acceptance inspection" }
    yield { input: query([archive(8, vehicles[2]!, 2), current(15, vehicles[0]!, 2, stage)], { names }, true) }
  }
}
