import { defineAdapter } from "../../adapter.mts"
import { filter } from "../../contracts/localdata.mts"
import { database } from "./database.mts"
import { present, workspace } from "./workspace.mts"

export const filterAdapter = (handles: "hierarchy" | "kind") =>
  defineAdapter(filter, (input, load) => database(input.subject, load, api => {
    const { current, findings, additionalPaths, displayNames, selections } = input
    const paths = [...findings.map(row => row.path), ...additionalPaths]
    const environment = workspace(api, input, { paths, names: displayNames })
    const workflowId = environment.open(current)
    for (const [index, row] of findings.entries()) {
      environment.create(workflowId, row.path.map(segment => segment.key), row.id, row.createdAt,
        [(index + 1) / (findings.length + 1), 0.5, 0])
    }
    const initial = present(api, workflowId, current, {}, handles).projection
    const facets = initial.filters.flatMap(facet => {
      if (handles === "hierarchy") {
        const parts = /^hierarchy:(\d+):(.+)$/.exec(facet.id)
        return parts ? [{ depth: Number(parts[1]), kind: parts[2]!, facet }] : []
      }
      // The flat wire format identifies a kind, with no level qualifier.
      // Only report a depth where the catalogue identifies it uniquely.
      const levels = paths.flatMap(path => path.flatMap(({ kind }, index) =>
        facet.id === kind.toLowerCase() || facet.id === "kind:" + kind ? [{ kind, depth: index + 1 }] : []))
      const level = levels[0]
      if (!level) return []
      const depth = levels.every(item => item.depth === level.depth) ? level.depth : undefined
      return [{ depth, kind: level.kind, facet }]
    })
    const filters = facets.flatMap(({ depth, kind, facet }) => depth === undefined ? [] : [{
      depth, kind, title: facet.title, options: facet.options.map(option => option.label),
    }])
    const before = { initial: initial.workItems.map(item => item.id), filters }
    const choices: Record<string, string[]> = {}
    for (const choice of selections) {
      const handle = facets.find(value => value.kind === choice.kind && (value.depth === undefined || value.depth === choice.depth))
      if (!handle) return { ...before, selected: null }
      // Send both selections to the single offered control if the same kind
      // occurs at multiple depths. Production determines the matching rows.
      const ids: string[] = choices[handle.facet.id] ?? []
      for (const value of choice.values) {
        const option = handle.facet.options.find(entry => entry.label === value)
        if (!option) return { ...before, selected: null }
        ids.push(option.id)
      }
      choices[handle.facet.id] = ids
    }
    const selected = present(api, workflowId, current, choices, handles).projection.workItems.map(item => item.id)
    return { ...before, selected }
  }))

export default filterAdapter("hierarchy")
