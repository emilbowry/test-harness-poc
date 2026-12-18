import { createHash } from "node:crypto"
import { z } from "zod"
import { group, term, type as entityType } from "../../fixtures/plant.mts"
import { unit } from "../../fixtures/reportdata.mts"
import { answer, BuildError } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import type { Cycle, Finding, Report } from "../../contracts/reportdata.mts"

const identity = z.string().min(1)
const key = (...values: unknown[]) => createHash("sha256").update(JSON.stringify(values)).digest("hex")
const distinct = (ids: string[]) => [...new Set(ids)]

/** Only the identity codecs belong to the configured implementation. The hierarchy,
 * inspection observations and event times are supplied by each scenario. */
function route(report: Report, branch: string) {
  return report.routes?.[branch] ?? [{ kind: "Subproject", id: branch }]
}

export function pinned(load: Operations, report: Report) {
  const { project, roles, groupKind = "Unit", dispatchKind = "Vehicle" } = report
  const branches = distinct([...report.branches, ...report.cycles.map(c => c.branch)])
  const assets = distinct([...report.assets, ...report.cycles.map(c => c.asset)])
  const views = distinct([...report.views, ...report.cycles.map(c => c.view)])
  const catalogue = new Map(report.cycles.flatMap(c => c.findings.map(f => [f.id, f] as const)))
  const categories = distinct([...catalogue.values()].map(f => f.kind))
  const routes = branches.map(branch => route(report, branch))
  const kinds = distinct(["Project", ...routes.flat().map(item => item.kind), groupKind, dispatchKind, ...categories])
  const parents = new Map<string, { kind: string, children: Map<string, Set<string>> }>()
  for (const path of routes) {
    const full = [{ kind: "Project", id: project }, ...path, { kind: groupKind, id: unit }]
    for (const [index, parent] of full.slice(0, -1).entries()) {
      const child = full[index + 1]!
      if (!parents.has(parent.id)) parents.set(parent.id, { kind: parent.kind, children: new Map() })
      const { children } = parents.get(parent.id)!
      if (!children.has(child.kind)) children.set(child.kind, new Set())
      children.get(child.kind)!.add(child.id)
    }
  }
  const assetGroups = categories.map(kind =>
    group(kind, [...catalogue.values()].filter(f => f.kind === kind).map(f => f.id)))
  const entities = [
    ...kinds.map(kind => entityType(kind)),
    ...[...parents].map(([id, entry]) => term(id, entry.kind,
      [...entry.children].map(([kind, ids]) => group(kind, [...ids])))),
    term(unit, groupKind, [group(dispatchKind, assets, true)]),
    ...assets.map(asset => term(asset, dispatchKind, assetGroups)),
    ...[...catalogue.values()].map(f => term(f.id, f.kind)),
  ].map(entity => ({ ...entity, nominal_id: entity.id }))
  const semanticNames: Record<string, string> = {
    ...Object.fromEntries(entities.map(entity => [entity.id, entity.category === "type" ? entity.kind : entity.id])),
    ...Object.fromEntries(roles.map(role => [role, role])),
    ...Object.fromEntries([...catalogue.values()].map(f => [f.id, f.label])),
    ...report.names,
  }
  const configuration = {
    kinds, dispatchKind, entities, roles, semanticNames,
    views: [{ id: "Side", values: views.map(id => ({ id })) }],
    workerAccountCaps: {}, photosPerWorkerPerEntity: 8,
    capabilities: Object.fromEntries(roles.map((role, index) =>
      [role, { commit: true, propagate: index === 0 }])),
  }
  const configuration_id = answer(identity, load().fn("identify")(configuration), "Pinned report configuration")
  return { ...configuration, configuration_id }
}

type Datum = {
  id: string
  createdAt: string
  createdBy: string
  witness: string
  note: string | null
  photos: string[]
  delta: number
}

type Node = {
  node: string
  nominal_id: string
  meta_data: { views: string[], severity: Finding["severity"], location: Finding["position"] | "n/a", index?: number }
}

export function packet(load: Operations, report: Report, cycle: Cycle, configurationId: string) {
  const hierarchy = [report.project, ...route(report, cycle.branch).map(item => item.id), unit, cycle.asset]
  const views = [cycle.view]
  const workflow = answer(identity, load().fn("workflow")({ hierarchy, selectedViews: views }), "Inspection identity")
  const opening = key(workflow, cycle.opened)
  const entries = distinct([...report.assets, ...report.cycles.map(c => c.asset)])
  const nodes: Node[] = hierarchy.map(id => ({
    node: id, nominal_id: id, meta_data: { views, location: "n/a", severity: "low",
      ...id === cycle.asset && { index: entries.indexOf(id) } },
  }))
  const relations = hierarchy.slice(1).map((child, i) => ({ parent: hierarchy[i]!, child }))
  const datums: Datum[] = []
  const holdings: { node: string, datum: string }[] = []
  const append = (node: string, id: string, createdAt: string, delta: number, role: number, note: string | null, photos: string[]) => {
    datums.push({ id, createdAt, delta, note, photos, createdBy: "staff-" + role, witness: "worker-" + role + "@example.test" })
    holdings.push({ node, datum: id })
  }

  // Represent a failed verification, its repair and the next decision as
  // separate visits. A cycle can retain several contributions to the same snag.
  const loops = Math.max(0, ...cycle.findings.map(f => f.history.filter(event => event === "fail").length))
  const changes = Array.from({ length: Math.min(2, cycle.phase) }, () => 1)
  if (cycle.phase >= 2) {
    for (let i = 0; i < loops; i++) changes.push(-1, 1)
  }
  for (let i = 2; i < cycle.phase; i++) changes.push(1)
  const begin = Date.parse(cycle.opened)
  const end = cycle.completed === null ? begin + 3600_000 : Date.parse(cycle.completed)
  if (!Number.isFinite(begin) || !Number.isFinite(end) || end <= begin) {
    throw new BuildError("The cycle must open before completion on a valid date")
  }
  const span = Math.max(1, changes.length)
  function instant(window: number) {
    if (window === 0) return cycle.opened
    if (window === changes.length && cycle.completed !== null) return cycle.completed
    return new Date(begin + Math.floor((end - begin) * window / span)).toISOString()
  }
  // Opening ID stays stable across the active and archived views of a cycle.
  let role = 0
  for (const [i, change] of [...changes, 0].entries()) {
    append(report.project, i === 0 ? opening : key(opening, "stage", i), instant(i), change, role, null, [])
    role += change
  }

  for (const [n, finding] of cycle.findings.entries()) {
    const node = key(opening, "finding", n)
    nodes.push({ node, nominal_id: finding.id, meta_data: {
      views, severity: finding.severity, location: finding.position ?? "n/a",
    } })
    relations.push({ parent: cycle.asset, child: node })
    const visit = (i: number, change: number, stage: number, note: string | null, photos: string[] = []) => {
      const fraction = (n + 1) / (cycle.findings.length + 1)
      append(node, key(node, i), instant(i + fraction), change, stage, note, photos)
    }
    visit(0, changes[0] ?? 0, 0, finding.note, finding.photos)
    if (cycle.phase >= 2) visit(1, 1, 1, null)
    let index = 2
    let balance = Math.min(cycle.phase, 2)
    for (const action of finding.history) {
      const change = action === "fail" ? -1 : 1
      const step = action === "repair" ? null : "[[META " + JSON.stringify({ verdict: action }) + "]]"
      visit(index++, change, balance, step)
      balance += change
    }
    if (balance < cycle.phase) visit(Math.max(index, changes.length - 1), cycle.phase - balance, balance, null)
  }
  const rows = { workflow_id: workflow, configuration_id: configurationId, nodes, relations,
    datums: datums.map(({ photos: _photos, ...item }) => item), holdings }
  const archive = { workflowId: workflow, configurationId, tenant: report.project, nodes, relations, datums, holdings }
  return { workflow, rows, archive, cycle }
}

/** Translate the same facts into the tree and maps consumed by the reporting library. */
export function tree(load: Operations, report: Report) {
  const cycle = report.cycles[0]
  if (!cycle) throw new BuildError("Expected an inspection to report")
  const configuration = pinned(load, report)
  const { archive } = packet(load, report, cycle, configuration.configuration_id)
  const occurrence = (id: string): object => {
    const node = archive.nodes.find(n => n.node === id)
    if (!node) throw new BuildError("No occurrence for " + id)
    const ids = new Set(archive.holdings.filter(h => h.node === id).map(h => h.datum))
    return {
      ...node, workflow_id: archive.workflowId, configuration_id: archive.configurationId,
      data: new Map(archive.datums.filter(d => ids.has(d.id)).map(d => [d.id, { ...d, photos: [] }])),
      children: archive.relations.filter(r => r.parent === id).map(r => occurrence(r.child)),
    }
  }
  return { configuration, workflow: occurrence(report.project) }
}
