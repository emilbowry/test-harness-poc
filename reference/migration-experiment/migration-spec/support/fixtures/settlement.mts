import type { z } from "zod"
import { workspace } from "./admin.mts"
import { administrator, projects as sites } from "./memberships.mts"
import { inspection, reportData } from "./reportdata.mts"
import type { administer, handoff } from "../contracts/settlement.mts"

function* projects() {
  for (const asset of ["cab", "lift"]) {
    yield { workflow: "route-" + asset, project: "terminal-" + asset, asset, label: "Bay " + asset,
      stages: ["Inspect", "Correct", "Verify"], operator: "administrator-" + asset,
      opened: "2026-01-03T09:00:00.000Z", worked: "2026-01-03T11:00:00.000Z", saved: "2026-01-04T10:01:00.000Z" }
  }
}

function* cohorts(action: z.infer<typeof administer.input>["action"]) {
  for (const project of projects()) for (const count of [1, 3]) {
    const members = Array.from({ length: count }, (_, i) => "checkout-" + i)
    const site = sites[0]!
    const report = reportData({ project: site, assets: [project.asset], roles: project.stages,
      cycles: [inspection({ asset: project.asset, phase: 0, opened: project.opened, source: "cold", completed: null })] })
    const selected = count === 1 ? 0 : 1
    const input: z.infer<typeof administer.input> = { ...project, project: site, action, members,
      workspace: workspace(project.operator, [[administrator]]), report,
      revoked: members[selected]!, evidence: "seal-note-" + count }
    yield { input }
  }
}
export function revoked() { return cohorts("member") }
export function evictions() { return cohorts("evict") }
export function closures() { return cohorts("close") }

function* histories(closing: number, returned: number) {
  for (const project of projects()) for (const count of [2, 5]) {
    const input: z.infer<typeof handoff.input> = { ...project, closing,
      decisions: Array.from({ length: count }, (_, i) => i < returned ? "return" : "advance") }
    yield { input }
  }
}
export function* advances() {
  for (const phase of [0, 1]) yield* histories(phase, 0)
}
export function* corrections() {
  for (const returned of [1, 2]) yield* histories(2, returned)
}
