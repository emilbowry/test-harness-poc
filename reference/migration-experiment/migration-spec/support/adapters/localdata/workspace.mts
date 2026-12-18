import { selectedFilters } from "./postFilter.mts"
import { z } from "zod"
import { answer } from "../../interfaces.mts"
import type { Hierarchy, Inspection } from "../../contracts/localdata.mts"
import type { Operations } from "../../production.mts"

type Level = Hierarchy["findings"][number]["path"][number]
type Catalogue = { paths: Level[][], names: Record<string, string> }
type Saved = { item: string, location: number[], previousOpening?: string, holdings: { createdAt: string, witnessed: boolean }[] }
type Group = { childKind: string, ordered: boolean, members: { id: string }[] }
type Entity = { id: string, category: "type" | "term", kind: string, nominal_id?: string,
  typeId?: string, children: Group[] }

function configuration(input: Inspection, catalogue: Catalogue) {
  const { project, unit, assets, dispatchKind, current, view } = input
  const names = { ...catalogue.names }
  const entities = new Map<string, Entity>()
  const kinds = new Set<string>()
  function term(id: string, kind: string, depth: number, label: string | null) {
    const existing = entities.get(id)
    if (existing) return existing
    const typeId = "type-" + depth + "-" + kind
    kinds.add(kind)
    if (!entities.has(typeId)) entities.set(typeId, { id: typeId, category: "type", kind, children: [] })
    const entity: Entity = { id, typeId, category: "term", kind, children: [] }
    if (label !== null) {
      entity.nominal_id = id
      names[id] = label
    }
    entities.set(id, entity)
    return entity
  }
  function connect(parent: Entity, child: Entity, ordered = false) {
    let group = parent.children.find(value => value.childKind === child.kind)
    if (!group) {
      group = { childKind: child.kind, ordered, members: [] }
      parent.children.push(group)
    }
    if (!group.members.some(value => value.id === child.id)) group.members.push({ id: child.id })
  }
  const site = term(project, "Project", 0, project)
  const bay = term(unit, "Unit", 1, unit)
  connect(site, bay)
  for (const asset of assets) connect(bay, term(asset, dispatchKind, 2, asset), true)
  for (const path of catalogue.paths) {
    let parent = entities.get(current)!
    for (const [index, level] of path.entries()) {
      const child = term(level.key, level.kind, index + 3, level.label)
      connect(parent, child)
      parent = child
    }
  }
  return {
    kinds: [...kinds], dispatchKind, entities: [...entities.values()],
    constituentIndices: [], entryViewDomains: [{}],
    views: [{ id: "Side", values: [{ id: view }] }], semanticNames: names,
    roles: ["Inspection", "Repair"], capabilities: { Inspection: { commit: true, propagate: true },
      Repair: { commit: true, propagate: false } },
    workerAccountCaps: { Inspection: 2, Repair: 2 }, photosPerWorkerPerEntity: 4,
  }
}

export function workspace(api: ReturnType<Operations>, input: Inspection, catalogue: Catalogue = { paths: [], names: {} }) {
  const { project, unit, subject, current, view, opening } = input
  const graph = configuration(input, catalogue)
  const configurationId = answer(z.string(), api.fn("pin")(graph), "Configuration identity")
  const pinned = { ...graph, configuration_id: configurationId }
  const hierarchy = (asset: string) => [project, unit, asset]
  const id = (asset: string) => answer(z.string(), api.fn("identify")({
    hierarchy: hierarchy(asset), selectedViews: [view],
  }), "Workflow address")
  const node = (key: string, location: number[] | "n/a" = "n/a", nominal = key) => ({
    node: key, nominal_id: nominal, meta_data: { severity: "medium", views: [view], location },
  })
  function record(asset: string, closed: boolean, saved?: Saved) {
    const boundary = {
      id: "boundary-" + asset, createdAt: opening, createdBy: subject, photos: [], note: null,
      witness: "opening@example.test", ...!closed && { delta: 0 },
    }
    const boundaries = saved?.previousOpening
      ? [{ ...boundary, id: "previous-" + asset, createdAt: saved.previousOpening }, boundary]
      : [boundary]
    const entries = (saved?.holdings ?? []).map(({ createdAt, witnessed }, i) => ({
      id: "entry-" + i, createdAt, createdBy: subject, photos: [], note: "Observation " + i,
      ...witnessed && { witness: "inspection@example.test", delta: 0 },
    }))
    return {
      nodes: [...hierarchy(asset).map(key => node(key)),
        ...saved ? [node(saved.item, saved.location, "catalogued-gasket")] : []],
      relations: [{ parent: project, child: unit }, { parent: unit, child: asset },
        ...saved ? [{ parent: asset, child: saved.item }] : []],
      datums: [...boundaries, ...entries],
      holdings: [...boundaries.map(entry => ({ node: project, datum: entry.id })),
        ...entries.map(entry => ({ node: saved!.item, datum: entry.id }))],
      members: closed ? [] : [subject], configuration_id: configurationId,
    }
  }
  function open(asset: string, closed = false, saved?: Saved) {
    const workflowId = id(asset)
    const { relations, ...value } = record(asset, closed, saved)
    api.fn("open")({ workflowId, acquisition: { configuration: pinned,
      workflow: { ...value, workflow_id: workflowId, entity_tree: relations } } })
    return workflowId
  }
  function advertise(assets: string[]) {
    api.fn("observe")({ response: { configurations: [], workflows: [],
      partial: assets.map(asset => ({ ...record(asset, false), cut: asset, members: [], partial_configuration: graph })) } })
  }
  function create(workflowId: string, selections: string[], item: string, createdAt: string, location: number[]) {
    const nodeIDs = selections.map((_, depth) => depth === selections.length - 1 ? item : item + "-level-" + depth)
    api.fn("create")({ workflowId, roleIndex: 0, parentNode: current, catalogueSelections: selections,
      nodeIDs: [nodeIDs], location, severity: "medium",
      content: { createdAt, createdBy: subject, photos: [], note: "Inspection " + item } })
  }
  return { open, create, id, advertise }
}

const surface = z.object({
  activeSiblingIds: z.array(z.string()),
  projection: z.object({
    chrome: z.object({ dispatchEntityPath: z.array(z.string()) }),
    train: z.object({ entity: z.object({ id: z.string() }),
      entityTree: z.object({ relations: z.array(z.object({ id: z.string() })) }) }),
    filters: z.array(z.object({ id: z.string(), title: z.string(),
      options: z.array(z.object({ id: z.string(), label: z.string() })) })),
    workItems: z.array(z.object({ id: z.string() })),
  }),
})
export function present(api: ReturnType<Operations>, workflowId: string, selectedNavigatorId: string,
  hierarchy: Record<string, string[]> = {}, handles: "hierarchy" | "kind" = "hierarchy") {
  const request = { workflowId, selectedNavigatorId, roleIndex: 0, closedHistory: false,
    selectedFilterIds: selectedFilters(handles, hierarchy),
    grid: { columns: 4, rows: 2 } }
  const response = answer(z.string(), api.fn("surface")(JSON.stringify(request)), "Work Surface response")
  return answer(surface, JSON.parse(response), "Work Surface")
}
