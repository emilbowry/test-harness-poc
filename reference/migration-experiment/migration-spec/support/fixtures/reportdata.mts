import type { Cycle, Finding, Report } from "../contracts/reportdata.mts"

export function defect(overrides: Partial<Finding> = {}): Finding {
  return {
    id: "gasket", label: "Gasket", kind: "Defect", severity: "low", position: null,
    note: "Loose gasket", photos: [], history: [], ...overrides,
  }
}

export function inspection(overrides: Partial<Cycle> = {}): Cycle {
  return {
    branch: "North", asset: "Coach-3", view: "Near",
    opened: "2026-09-10T08:00:00.000Z", completed: "2026-09-10T13:00:00.000Z",
    source: "archive", phase: 3, findings: [defect()], ...overrides,
  }
}

export function reportData(overrides: Partial<Report> = {}): Report {
  return {
    project: "hawthorn", branches: ["North", "South"], assets: ["Coach-3", "Coach-1", "Coach-2"],
    views: ["Near", "Far"], roles: ["Inspect", "Repair", "Verify"], names: {}, cycles: [inspection()],
    ...overrides,
  }
}

export const unit = "Unit-4"
export function* namedStages() {
  const roles = ["survey", "repair", "verify"]
  const cycles = [inspection({ findings: [defect({ history: ["pass"] })] })]
  for (const labels of [["First check", "Workshop", "Final inspection"], ["Intake", "Rework", "Quality control"]]) {
    const names = Object.fromEntries(roles.map((role, i) => [role, labels[i]!]))
    yield { input: reportData({ roles, names, cycles }), labels }
  }
}

export function* nestedHeadings() {
  const project = "central"
  for (const branch of ["North", "South"]) for (const asset of ["Coach-3", "Coach-1"]) {
    const names = {
      [project]: "Overall programme", [branch]: "Maintenance group " + branch,
      [unit]: "Formation " + branch, [asset]: "Inspection " + asset,
    }
    for (const [groupKind, dispatchKind] of [
      ["Unit", "Vehicle"], ["Area", "Pump"], ["Fleet", "Station"], ["Building", "Vehicle"],
    ] as const) {
      const input = reportData({ project, names, groupKind, dispatchKind, cycles: [inspection({ branch, asset })] })
      yield { input, containers: [names[project], names[branch]!], dispatch: [names[unit], names[asset]!] }
    }
  }
}
