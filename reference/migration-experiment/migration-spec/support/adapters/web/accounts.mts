import type { Workspace } from "../../contracts/admin.mts"
import type { Grant } from "../../contracts/memberships.mts"
import type { Operations } from "../../production.mts"
import { Blocked } from "../../interfaces.mts"
import { accountWire, encodeGrant, type Format } from "../wire.mts"
import { provider, type ApiRequest } from "./provider.mts"

export const createButton = '[data-testid="create-account-button"] button'
export const deniedPanel = '[data-testid="access-denied"]'
export const inviteEmail = "#accounts_invite_email"
export const rosterPath = /^\/tenants\/([^/]+)\/memberships$/

function projectDelivery(id: string, title: string) {
  return { publicationId: "edition-" + id, configuration: {
    entryId: id, constituentIndices: [], entryViewDomains: [], views: [], kinds: ["Project"],
    entities: [{ id: "type-" + id, category: "type", kind: "Project", children: [] },
      { id, category: "term", typeId: "type-" + id, kind: "Project", nominal_id: id, children: [] }],
    semanticNames: [[id, title]], workConfigurations: [],
  } }
}

export function rosterRow(membership: Grant, format: Format) {
  const email = membership.subject + "@example.test"
  return { membership: encodeGrant(format, membership), email, displayName: email, status: "CONFIRMED" }
}

type Override = (request: ApiRequest) => Response | undefined | Promise<Response | undefined>

export function administration(load: Operations, input: Workspace, override: Override) {
  const account = input.account
  const format = load.accountFormat()
  const service = provider(account.subject, { email: account.email }, async request => {
    const response = await override(request)
    if (response) return response
    const { path, method } = request
    if (path === "/me") return Response.json(accountWire(format, account))
    const project = path.match(/^\/configuration\/roots\/([^/]+)$/)?.[1]
    if (project) return Response.json(projectDelivery(project, input.projects[project] ?? project))
    if (/^\/tenants\/[^/]+\/account-inputs$/.test(path)) {
      return Response.json({
        roles: input.stages.map(stage => ({ roleIndex: stage.index, labels: [stage.label] })),
        workerAccountCaps: input.stages.map(stage => [String(stage.index), stage.cap]),
      })
    }
    const tenant = path.match(rosterPath)?.[1]
    if (method === "GET" && tenant) {
      return Response.json({ accounts: input.roster.filter(row => row.tenant === tenant).map(m => rosterRow(m, format)) })
    }
    if (method === "GET") return Response.json({}, { status: 404 })
    throw new Blocked("Unmodelled API request " + method + " " + path)
  })
  return service
}

export function scoped(requests: ApiRequest[]) {
  return requests.flatMap(r => {
    const project = r.path.match(rosterPath)?.[1]
    return project ? [project] : []
  })
}

export const invitationPicker = '[data-testid="accounts_active_project_select"] [role="combobox"]'
