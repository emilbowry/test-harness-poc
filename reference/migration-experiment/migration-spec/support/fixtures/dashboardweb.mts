import { createHash } from "node:crypto"
import type { Cycle, Finding } from "../contracts/reportdata.mts"
import { defect, inspection, reportData } from "./reportdata.mts"
import { workspace } from "./admin.mts"
import { administrator, people, projects } from "./memberships.mts"

const operator = () => workspace(people[0]!, [[administrator]])
const project = projects[0]!
const assets: [string, string, string] = ["Coach-3", "Coach-1", "Coach-2"]
const [primary, second, other] = assets
const clock = (day: number, hour: number) => new Date(Date.UTC(2026, 8, day, hour)).toISOString()
const photo = (day: number) => createHash("sha256").update("witness-" + day).digest("hex")
const assigned = (n: number) => ({
  subject: "worker-" + n, email: "participant-" + n + "@example.test", displayName: "Inspector " + n,
})
const seal = () => defect({ id: "seal", label: "Seal split", note: "Check the door seal" })
const cover = () => defect({ id: "cover", label: "Damaged cover", note: "Cover torn near bracket" })
const hinge = () => defect({ id: "hinge", label: "Missing hinge", note: "Hinge latch absent" })

function completed(day: number, asset: string, findings: Finding[], view = "Near"): Cycle {
  return inspection({ asset, findings, opened: clock(day, 8), completed: clock(day, 16), view })
}
function active(asset: string, findings: Finding[]): Cycle {
  return inspection({ asset, findings, source: "cold", completed: null, opened: clock(26, 10), phase: 1 })
}
function collection(cycles: Cycle[]) {
  return { ...operator(), report: reportData({ project, assets, cycles }) }
}
export function* activePanels() {
  for (const n of [1, 3]) {
    const participants = Array.from({ length: n }, (_, i) => assigned(i + 1))
    const findings = n === 1 ? [seal()] : [seal(), cover()]
    yield { input: { ...collection([active(n === 1 ? primary : second, findings)]), participants } }
  }
}
export function* interrupted() {
  for (const { input } of activePanels()) for (const interruption of ["unavailable", "changed"] as const) {
    yield { input: { ...input, interruption, replacement: assigned(9) } }
  }
}
export function* choices() {
  for (const { input } of activePanels()) for (const action of ["evict", "close"] as const) {
    yield { input: { ...input, action } }
  }
}

function reportSelection(current: Cycle, earlier: Cycle[]) {
  const cycles = [...earlier, current]
  return { input: { ...collection(cycles), selected: cycles.length - 1 } }
}
export function* evidenceHistories() {
  const current = completed(12, primary, [seal()])
  for (const days of [[5], [7, 2, 9], [9, 7, 2]]) {
    const previous = days.map(day => completed(day, primary, [{ ...seal(), photos: [photo(day)] }]))
    yield reportSelection(current, [...previous, completed(11, primary, [cover()])])
  }
}
export function* separateHistories() {
  for (const asset of [primary, second]) {
    const current = completed(16, asset, [seal()])
    const elsewhere = asset === primary ? second : primary
    yield reportSelection(current, [
      completed(14, elsewhere, [seal()]), completed(1, asset, [seal()]), completed(4, asset, [seal()], "Far"),
    ])
    yield reportSelection(current, [
      completed(2, asset, [seal()], "Far"), completed(3, elsewhere, [seal()]),
      completed(8, asset, [seal()]), completed(10, asset, [seal()]),
    ])
  }
}
export function* bouncedWork() {
  for (const n of [2, 4]) {
    const history: Finding["history"] = []
    for (let i = 0; i < n; i++) history.push("fail", "repair")
    history.push("pass")
    yield reportSelection(completed(17, primary, [seal()]), [completed(4, primary, [{ ...seal(), history }])])
  }
}
export function* currentWork() {
  for (const findings of [[seal()], [seal(), cover()]]) {
    yield { input: collection([
      completed(15, primary, findings), completed(7, primary, [seal()]), completed(5, second, [hinge()]),
      active(primary, [...findings, hinge()]), active(second, [seal()]),
    ]) }
  }
}
export function* scopes() {
  for (const [more, fewer] of [[primary, second], [second, primary]] as const) {
    const rows = [
      ...[9, 3].map(day => completed(day, fewer, [cover()])),
      ...[4, 7, 1, 5].map(day => completed(day, other, [hinge()])),
      ...[6, 10, 2].map(day => completed(day, more, [seal()])),
      completed(12, more, [hinge()]),
    ]
    yield { input: { ...collection(rows), excluded: other } }
  }
}
