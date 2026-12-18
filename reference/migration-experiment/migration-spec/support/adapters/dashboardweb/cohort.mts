import { z } from "zod"
import type { Workspace } from "../../contracts/admin.mts"
import type { Panel } from "../../contracts/dashboardweb.mts"
import { answer } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import { administration } from "../web/accounts.mts"
import { reportApi } from "../reportdata/api.mts"
import { visit } from "./shared.mts"
import type { BrowserSession } from "../web/browser.mts"

const change = z.object({ action: z.string() })
export function cohort(input: Panel, load: Operations,
  fault?: { interruption: "unavailable" | "changed", replacement: Panel["participants"][number] }) {
  let api = reportApi(load, input.report, { members: input.participants.map(person => person.subject) })
  let roster = input.participants
  const commands: { action: string, project: string, workflow: number }[] = []
  let retired = false
  const services = administration(load, input, request => {
    const { path, method, body } = request
    const match = /^\/projects\/([^/]+)\/workflows\/([^/]+)\/(cohort|administration)$/.exec(path)
    if (retired && path.endsWith("/workflow-observation")) return new Response(null, { status: 404 })
    if (!match) return api.respond(request)
    const project = decodeURIComponent(match[1]!)
    const workflow = api.cycles.findIndex(item => item.workflow === decodeURIComponent(match[2]!))
    if (match[3] === "administration" && method === "POST") {
      const { action } = answer(change, body, "Workflow action")
      commands.push({ action, project, workflow })
      if (fault && commands.length === 1) {
        if (fault.interruption === "unavailable") return new Response(null, { status: 503 })
        roster = [fault.replacement]
        return new Response(null, { status: 409 })
      }
      roster = []
      return new Response(null, { status: 204 })
    }
    if (match[3] === "cohort" && method === "GET" && !retired && workflow >= 0 && project === input.report.project) {
      return Response.json({ members: roster.map(person => person.subject), roster })
    }
    return new Response(null, { status: 404 })
  })
  return { ...services, commands, settle() {
    retired = true
    api = reportApi(load, { ...input.report, cycles: [] })
  } }
}

export async function openCohort(input: Workspace, app: BrowserSession) {
  await visit(input, app, "/dashboard")
  await app.page.getByRole("button", { name: "Inspect cohort", exact: true }).click()
  const dialog = app.page.getByRole("dialog", { name: /Workflow cohort/i })
  await dialog.getByRole("listitem").first().waitFor()
  return dialog
}
