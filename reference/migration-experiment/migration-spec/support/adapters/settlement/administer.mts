import { z } from "zod"
import { browserAdapter } from "../web/browser.mts"
import { administration } from "../web/accounts.mts"
import { openCohort } from "../dashboardweb/cohort.mts"
import { reportApi } from "../reportdata/api.mts"
import type { ApiRequest } from "../web/provider.mts"
import { administer } from "../../contracts/settlement.mts"
import { answer, callable, Failure, pending } from "../../interfaces.mts"
import { event, policy } from "../service/directory.mts"
import { call, instance } from "../service/runtime.mts"
import { datum, node, storage } from "./storage.mts"
import { withCache } from "./valkey.mts"

const endpoint = /^\/projects\/([^/]+)\/workflows\/([^/]+)\/(cohort|administration)$/

const observe = (connection: object) => browserAdapter(administer, (input, load) => {
  const dashboard = reportApi(load, input.report, { members: input.members })
  const workflow = dashboard.cycles[0]!.workflow
  const route: { respond?: (request: ApiRequest) => Promise<Response> } = {}
  const browser = administration(load, input.workspace, request => {
    if (endpoint.test(request.path) && route.respond) return route.respond(request)
    return dashboard.respond(request)
  })
  return { ...browser, route, workflow, load }
}, async (input, app, { route, workflow, load }) => {
  // Each browser context starts with an empty isolated store. Keep it alive
  // through context.close() for automatic roster reloads after the action.
  await call(connection, "flushdb")
  const { project, members, asset, revoked, operator, action, evidence } = input
  const services = storage(load, input)
  const ops = load()
  const hot = instance(ops.value("hot"), connection)
  const structure = { nodes: [node(project), node(asset)], relations: [{ parent: project, child: asset }],
    datums: [], holdings: [] }
  const opening = datum("opening", input.opened, 0, revoked)
  await call(services.cold, "settleFromEmpty", workflow, "pinned", structure, async () => {}, undefined, undefined, () => opening)
  await call(hot, "initialise", project, workflow, "pinned", { ...structure, datums: [opening],
    holdings: [{ node: project, datum: opening.id }] })
  for (const member of members) {
    if (!await call(hot, "fork", project, workflow, member, "pinned", 0)) throw new Failure("Checkout refused")
  }
  const contribution = datum(evidence, input.worked, 1, revoked)
  const checkout = load.accountFormat() === "role-set" ? [{ subject: revoked, roleIndex: 0 }] : []
  if (!await call(hot, "sync", project, workflow, {
    nodes: [], relations: [], datums: [contribution], holdings: [{ node: asset, datum: evidence }],
  }, ...checkout, [evidence])) throw new Failure("Submission refused")
  const grants = new Set(members)
  if (action === "member") grants.delete(revoked)
  const handler = ops.fn("handler")({ ...services, hot,
    authorizeAdministrative: async ({ subject }: { subject: string }) => {
      if (subject !== operator) throw new Failure("Only the administrator has authority to evict")
    },
    accountDetails: async (subject: string) => ({ displayName: subject, email: subject + "@example.test" }),
    authorizeWorker: async ({ subject }: { subject: string }) => {
      if (!grants.has(subject)) throw new Failure("Worker role has been revoked")
    },
  })
  const handle = callable(ops.fn("gateway")(handler, policy), "Cohort API")
  const roster = async () => {
    const state = await call(hot, "read", project, workflow)
    return answer(z.object({ members: z.array(z.string()) }).nullish(), state, "Published checkouts")?.members ?? null
  }
  const before = await roster()
  if (!before) throw new Failure("Active inspection not found")
  let accepted = false
  // Pass the real dashboard path, selected role and request body through
  // the production gateway. Intercept only the external transport.
  route.respond = async request => {
    const match = endpoint.exec(request.path)!
    if (!request.headers.has("authorization")) return new Response(null, { status: 401 })
    const tenant = decodeURIComponent(match[1]!)
    const workflowId = decodeURIComponent(match[2]!)
    if (tenant !== project || workflowId !== workflow) return new Response(null, { status: 404 })
    const role = request.headers.get("x-visaris-active-role")
    const body = answer(z.object({}).passthrough().nullish(), request.body, "Dashboard command")
    const inputEvent = event(operator, request.path, { pid: tenant, workflowId }, role ? [role] : [], body ?? undefined, request.method)
    const reply = answer(z.object({ statusCode: z.number(), body: z.string().optional() }),
      await pending(handle(inputEvent), "Cohort request"), "Cohort response")
    if (request.method === "POST") accepted = reply.statusCode >= 200 && reply.statusCode < 300
    return new Response(reply.body ?? null, { status: reply.statusCode, headers: { "content-type": "application/json" } })
  }
  const dialog = await openCohort(input.workspace, app)
  const people = dialog.getByRole("listitem")
  const visibleBefore = await people.allInnerTexts()
  if (action === "member") {
    await people.filter({ hasText: revoked }).getByRole("button", { name: "Evict", exact: true }).click()
  } else {
    await dialog.getByRole("button", { name: action === "close" ? "Force close" : "Evict all", exact: true }).click()
  }
  const posted = app.page.waitForResponse(r => r.request().method() === "POST" && endpoint.test(new URL(r.url()).pathname))
  const confirm = dialog.getByRole("button", { name: action === "close" ? "Confirm close" : "Confirm eviction", exact: true })
  await Promise.all([posted, confirm.click()])
  const { cold, archive } = services.reopen()
  const archived = await call(archive, "latestCompletion", project, workflow)
  const settled = await call(cold, "read", workflow)
  const saved = answer(z.object({ datums: z.array(z.object({ id: z.string() })) }).nullish(), settled, "Stored evidence")
  return { before, visibleBefore, after: await roster(), accepted,
    archived: archived != null, saved: saved?.datums.map(value => value.id) ?? [] }
})

export default function run(...args: Parameters<ReturnType<typeof observe>>) {
  return withCache(connection => observe(connection)(...args))
}
