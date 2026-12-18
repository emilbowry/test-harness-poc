import { z } from "zod"
import type { Cycle } from "../../contracts/review.mts"
import type { Operations } from "../../production.mts"
import { answer, record, method, pending } from "../../interfaces.mts"

function snapshot(cycle: Cycle) {
  const { project, workflow, completedAt, finding, datum } = cycle
  const pairs = [["base", "opening"], ["dispatch", "dispatch-note"], [finding, datum]] as const
  return { tenant: project, workflowId: workflow, configurationId: "single-stage",
    nodes: pairs.map(([node]) => ({ node, meta_data: { severity: "low", location: "n/a", views: [] } })),
    relations: [{ parent: "base", child: "dispatch" }, { parent: "dispatch", child: finding }],
    datums: pairs.map(([node, id]) => ({ id, createdAt: completedAt, createdBy: "inspector", witness: "witness",
      note: node, photos: [], ...node === "base" && { delta: 1 } })),
    holdings: pairs.map(([node, datum]) => ({ node, datum })) }
}

export function store(load: Operations) {
  const files = new Map<string, string>()
  let changed = false
  const mutate = async () => { changed = true }
  const port = load().fn("reader")({
    contains: async (key: string) => files.has(key),
    getIfPresent: async (key: string) => {
      const entry = files.get(key)
      return entry === undefined ? null : new TextEncoder().encode(entry)
    },
    put: mutate, putIfUnchanged: mutate, remove: mutate,
  }, async () => 1)
  return {
    port, changed: () => changed,
    seed(cycle: Cycle, historical: boolean) {
      const suffix = cycle.workflow + (historical ? "/" + cycle.completedAt : "") + ".json"
      files.set("archives-by-project/" + cycle.project + "/" + suffix, JSON.stringify({ workflowId: cycle.workflow }))
      files.set("archive-objects/" + suffix, JSON.stringify(snapshot(cycle)))
    },
    async read(request: Cycle) {
      const read = method(record(port, "Archive reader"), "readExactCompletion")
      const result = await pending(read(request.project, request.workflow, request.completedAt), "Historical lookup")
      if (result === undefined || result === null) return null
      const data = answer(z.object({ tenant: z.string(), workflowId: z.string(), completedAt: z.string(),
        holdings: z.array(z.object({ node: z.string(), datum: z.string() })),
        relations: z.array(z.object({ child: z.string(), parent: z.string() })),
      }), result, "Archived evidence")
      const leaf = data.holdings.find(h => !data.relations.some(edge => edge.parent === h.node))
      return { project: data.tenant, workflow: data.workflowId, completedAt: data.completedAt,
        finding: leaf?.node ?? "", datum: leaf?.datum ?? "" }
    },
  }
}
