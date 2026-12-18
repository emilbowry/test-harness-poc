export function group(childKind: string, ids: string[], ordered = false) {
  return { childKind, ordered, members: ids.map(id => ({ id })) }
}
export const type = (kind: string, children: ReturnType<typeof group>[] = []) =>
  ({ id: "type-" + kind, kind, children, category: "type" as const })
export const term = (id: string, kind: string, children: ReturnType<typeof group>[] = []) =>
  ({ id, typeId: type(kind).id, kind, children, category: "term" as const })
export function plant(project: string, dispatchKind: string, branches: string[], assets: string[], names: Record<string, string>, unit: string) {
  const kinds = ["Project", "Subproject", "Unit", dispatchKind, "Panel"]
  const entities = [
    ...kinds.map(kind => type(kind)),
    term(project, "Project", [group("Subproject", branches)]),
    ...branches.map(branch => term(branch, "Subproject", [group("Unit", [unit])])),
    term(unit, "Unit", [group(dispatchKind, assets, true)]),
    ...assets.map(asset => term(asset, dispatchKind, [group("Panel", ["housing", "cover"])])),
    term("housing", "Panel"), term("cover", "Panel"),
  ]
  return {
    kinds, dispatchKind, entities, constituentIndices: [], entryViewDomains: [{}],
    views: [{ id: "Side", values: [{ id: "Near" }, { id: "Far" }] }],
    semanticNames: names, roles: ["Inspection", "Remediation", "Verification"], capabilities: {},
    workerAccountCaps: {}, photosPerWorkerPerEntity: 4,
  }
}
