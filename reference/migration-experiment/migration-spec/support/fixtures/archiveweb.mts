import { png } from "./media.mts"
import type { Cycle, Report } from "../contracts/reportdata.mts"
import { workspace } from "./admin.mts"
import { administrator, people, projects } from "./memberships.mts"
import { defect, inspection, reportData } from "./reportdata.mts"

function loggedIn(report: Report, multiple = false) {
  const user = workspace(people[0]!, multiple ? [[administrator], [administrator]] : [[administrator]])
  return { ...user, previous: report.project, report }
}

function completion(day: number, override: Partial<Cycle> = {}) {
  const date = "2026-09-" + day.toString().padStart(2, "0")
  return inspection({
    opened: date + "T08:00:00.000Z", completed: date + "T13:00:00.000Z",
    findings: [defect({ note: "Seal inspection " + day })], ...override,
  })
}

// The same asset and view recur in distinct openings. Each filter excludes at
// least one row that passes the preceding filters, including rows beyond page 1.
function catalogue() {
  return reportData({
    project: projects[0]!, assets: ["Coach-3", "Coach-1", "Pump-8"],
    cycles: [
      completion(16), completion(19, { asset: "Pump-8" }), completion(12),
      completion(17, { asset: "Coach-1" }), completion(13, { view: "Far" }),
      completion(14, { asset: "Pump-8" }), completion(18), completion(11),
      completion(15, { view: "Far" }),
    ],
  })
}
export function* searches() {
  const report = catalogue()
  for (const view of ["Near", "Far"]) {
    yield { input: { ...loggedIn(report), search: "Coach", from: "2026-09-12", through: "2026-09-17",
      asset: "Coach-3", view } }
  }
}

export function* interruptions() {
  const report = catalogue()
  yield { input: { ...loggedIn(report), initial: "Coach", next: "Pump", other: null } }
  yield { input: { ...loggedIn(report), initial: "Pump", next: "Coach", other: null } }
  const other = reportData({ project: projects[1]!, cycles: [completion(21), completion(22)] })
  yield { input: { ...loggedIn(report, true), initial: "Coach", next: "", other } }
}

export function* galleries() {
  const images = Object.fromEntries([png(5, 20, 150), png(199, 85, 50)])
  const item = defect({ photos: Object.keys(images) })
  const report = reportData({ cycles: [completion(10, { findings: [item] })] })
  for (const start of [0, 1]) {
    const keys: ("ArrowLeft" | "ArrowRight")[] = start === 0 ? ["ArrowRight", "ArrowLeft"] : ["ArrowLeft", "ArrowRight"]
    yield { input: { ...loggedIn(report), images, selected: 0, start, keys } }
  }
}

function repeated(count: number) {
  return reportData({ cycles: Array.from({ length: count }, (_, i) => completion(i + 10)) })
}
export function* views() {
  for (const count of [1, 2]) {
    const findings = [defect(), defect({ id: "joint", label: "Joint", note: "Joint misaligned" })].slice(0, count)
    yield { input: { ...loggedIn(reportData({ cycles: [completion(12, { findings })] })), selected: 0 } }
  }
}
export function* exportsByCycle() {
  const base = loggedIn(repeated(2))
  for (const selected of [0, 1]) {
    yield { input: { ...base, selected, substitute: null } }
    yield { input: { ...base, selected, substitute: 1 - selected } }
  }
}
export function* limits() {
  const base = loggedIn(repeated(11))
  const order = base.report.cycles.map((_, index) => index)
  yield { input: { ...base, order, remove: order[0]! } }
  yield { input: { ...base, order: order.toReversed(), remove: order[5]! } }
}
export function* interruptedBatches() {
  const base = loggedIn(repeated(3))
  for (const unavailable of [0, 1, 2]) yield { input: { ...base, unavailable } }
}
export function* printouts() {
  const report = reportData({ cycles: [
    completion(13, { asset: "Coach-1", findings: [defect({ note: "Gasket fractured" }),
      defect({ id: "window", label: "Window", note: "Glass chipped" })] }),
    completion(14, { asset: "Coach-2", view: "Far", findings: [defect({ note: "Paint peeling" })] }),
  ] })
  for (const selected of [0, 1]) yield { input: { ...loggedIn(report), selected } }
}
export function* reviews() {
  const base = loggedIn(repeated(2))
  const reviews = [
    { status: "Follow-Up Needed", comment: "Examine the gasket again" },
    { status: "QA Approved", comment: "Remedial work checked" },
  ]
  for (const selected of [0, 1]) yield { input: { ...base, selected, reviews } }
}
