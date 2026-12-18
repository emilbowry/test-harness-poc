// Catalogue depth is relative to the selected dispatch item on the Work Surface.
export type FilterFormat = "hierarchy" | "kind"

export function selectedFilters(format: FilterFormat, choices: Record<string, string[]> = {}) {
  const common = { severity: [], status: [], grid: [] }
  return format === "hierarchy" ? { ...common, hierarchy: choices, component: [], defect: [] }
    : { ...common, ...choices }
}

export function facetFor<T extends { id: string }>(
  filters: T[], format: FilterFormat, depth: number, kind: string,
) {
  return filters.find(filter => format === "hierarchy"
    ? filter.id === "hierarchy:" + depth + ":" + kind
    : filter.id === kind.toLowerCase() || filter.id === "kind:" + kind)
}
