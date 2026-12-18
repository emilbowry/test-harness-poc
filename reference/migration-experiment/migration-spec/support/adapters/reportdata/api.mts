import { z } from "zod"
import { answer } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import type { Report } from "../../contracts/reportdata.mts"
import type { ApiRequest } from "../web/provider.mts"
import { packet, pinned } from "./dataset.mts"

const origin = "https://api.example.test"
const pageRequest = z.object({ cursor: z.string().nullish(), limit: z.number().int().positive().optional() })
const workflowRequest = z.object({
  workflows: z.array(z.object({ workflowId: z.string() })).optional(),
  evidence: z.object({ workflowId: z.string(), digests: z.array(z.string()) }).optional(),
})
const wire = z.object({ configuration_id: z.string(), entities: z.array(z.unknown()), roles: z.array(z.string()),
  views: z.array(z.unknown()), kinds: z.array(z.string()) }).passthrough()
const photo = (digest: string) => ({ digest, url: origin + "/evidence/" + digest + ".png" })

// The browser requests the signed objects using fetch, separately from the
// authenticated API. Both hosts are captured by the isolated browser context.
export function reportApi(load: Operations, report: Report,
  options: { pageSize?: number, members?: readonly string[] } = {}) {
  const project = encodeURIComponent(report.project)
  const root = "/projects/" + project
  const definition = pinned(load, report)
  const configuration_id = definition.configuration_id
  const encoded = answer(wire, load().fn("encode")(definition), "Configuration delivery")
  const prefix = "/objects/" + project + "/" + configuration_id
  const configuration = { configuration_id, url: origin + prefix + "/configuration.json" }
  const cycles = report.cycles.map(cycle => {
    const data = packet(load, report, cycle, configuration_id)
    const completed_at = cycle.completed ?? cycle.opened
    const archive_url = origin + prefix + "/" + data.workflow + "/" + encodeURIComponent(completed_at) + ".json"
    const reference = { workflow_id: data.workflow, configuration_id, completed_at, archive_url }
    const evidence = [...new Set(data.archive.datums.flatMap(datum => datum.photos))].map(photo)
    const delivery = { workflow_id: data.workflow, completed_at, configuration, archive_url, evidence }
    return { ...data, reference, delivery }
  })
  const archiveItems = cycles.filter(({ cycle }) => cycle.source !== "cold" && cycle.completed !== null)
  const activeItems = cycles.filter(({ cycle }) => cycle.source !== "archive")

  function page(request: ApiRequest, archived: boolean) {
    const { cursor, limit } = answer(pageRequest, request.body ?? {}, "Report page request")
    const source = archived ? archiveItems : activeItems
    const start = cursor == null ? 0 : Number(cursor.replace(/^offset-/, ""))
    if (!Number.isSafeInteger(start) || start < 0) return new Response(null, { status: 400 })
    const end = start + Math.min(options.pageSize ?? Infinity, limit ?? 50)
    const records = source.slice(start, end)
    const recordsOnPage = archived
      ? { archives: records.map(item => item.reference) }
      : { workflows: records.map(item => item.rows) }
    return Response.json({ ...recordsOnPage, configurations: records.length ? [configuration] : [],
      next_cursor: end < source.length ? "offset-" + end : null })
  }

  function observe(request: ApiRequest) {
    const { evidence, workflows } = answer(workflowRequest, request.body, "Active workflow request")
    if (evidence) {
      const found = activeItems.find(item => item.workflow === evidence.workflowId)
      if (!found) return new Response(null, { status: 404 })
      return Response.json({ evidence: found.delivery.evidence.filter(item => evidence.digests.includes(item.digest)) })
    }
    const observations = activeItems.filter(item => workflows?.some(w => w.workflowId === item.workflow))
      .map(({ cycle, archive }) => ({
        cut: cycle.asset, configuration_id, members: options.members ?? [],
        nodes: archive.nodes, relations: archive.relations, datums: archive.datums, holdings: archive.holdings,
      }))
    return Response.json({ workflows: observations, configurations: observations.length ? [encoded] : [], partial: [] })
  }

  function respond(request: ApiRequest): Response | undefined {
    const { path, query } = request
    if (path === "/tenants/" + project + "/member-labels") return Response.json({ labels: [] })
    if (path === root + "/administrative/archives") return page(request, true)
    if (path === root + "/administrative/cold-workflows") return page(request, false)
    if (path === root + "/workflow-observation") return observe(request)
    if (origin + path === configuration.url) return Response.json(encoded)
    const object = archiveItems.find(item => item.reference.archive_url === origin + path)
    if (object) return Response.json(object.archive)
    const detail = root + "/administrative/archives/"
    if (path.startsWith(detail) && !path.slice(detail.length).includes("/")) {
      const workflow = decodeURIComponent(path.slice(detail.length))
      const requested = query.get("completedAt")
      const matches = archiveItems.filter(item => item.workflow === workflow)
      const result = requested === null
        ? matches.toSorted((a, b) => b.reference.completed_at.localeCompare(a.reference.completed_at))[0]
        : matches.find(item => item.reference.completed_at === requested)
      return result ? Response.json(result.delivery) : new Response(null, { status: 404 })
    }
    if (cycles.some(c => c.delivery.evidence.some(image => image.url === origin + path))) {
      const pixel = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNg+A8AAQIBAEK+vGgAAAAASUVORK5CYII="
      return new Response(Uint8Array.from(Buffer.from(pixel, "base64")), { headers: { "content-type": "image/png" } })
    }
    return undefined
  }
  return { cycles, respond, configuration }
}
