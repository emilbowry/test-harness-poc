import type { Locator, Page } from "playwright-core"
import { z } from "zod"
import type { Workspace } from "../../contracts/admin.mts"
import type { Report } from "../../contracts/reportdata.mts"
import { Failure } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import { reportApi } from "../reportdata/api.mts"
import { administration } from "../web/accounts.mts"
import { signIn, type BrowserSession } from "../web/browser.mts"
import type { ApiRequest } from "../web/provider.mts"

type ArchiveInput = Workspace & { report: Report }
type ArchiveData = ReturnType<typeof reportApi>
type Override = (request: ApiRequest, api: ArchiveData) => Response | Promise<Response | undefined> | undefined
export const detail = /^\/projects\/[^/]+\/administrative\/archives\/([^/]+)$/
const review = /^\/projects\/[^/]+\/administrative\/archives\/([^/]+)\/review$/
const cursor = z.object({ cursor: z.string() })

export function services(input: ArchiveInput, load: Operations, custom?: Override, pageSize = 25) {
  const data = reportApi(load, input.report, { pageSize })
  const reads: (string | null)[] = []
  const server = administration(load, input, async request => {
    if (detail.test(request.path)) reads.push(request.query.get("completedAt"))
    const result = await custom?.(request, data)
    if (result) return result
    if (request.path.endsWith("/member-labels")) return Response.json({ labels: [] })
    const workflow = review.exec(request.path)?.[1]
    if (workflow) {
      return Response.json({ workflowId: decodeURIComponent(workflow), completedAt: request.query.get("completedAt"),
        summary: { status: "Unreviewed", version: 0, updatedAt: null, updatedBy: null },
        comments: [], nextCursor: null })
    }
    return data.respond(request)
  })
  return { ...server, reads }
}

export function delayed(input: ArchiveInput & { other: Report | null }, load: Operations) {
  const other = input.other && reportApi(load, input.other, { pageSize: 2 })
  const ready = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  let held = false
  const server = services(input, load, async (request, api) => {
    if (other && request.path.startsWith("/projects/" + input.other!.project + "/")) {
      return other.respond(request)
    }
    if (!held && request.path.endsWith("/administrative/archives") && cursor.safeParse(request.body).success) {
      held = true
      ready.resolve()
      await release.promise
    }
    return api.respond(request) ?? other?.respond(request)
  }, 2)
  return {
    ...server, release: release.resolve,
    async waitUntilHeld() {
      const timer = AbortSignal.timeout(3000)
      await Promise.race([ready.promise, new Promise<never>((_, reject) => {
        timer.addEventListener("abort", () => reject(new Failure("Discovery did not request the following archive page")), { once: true })
      })])
    },
  }
}

export async function visit(input: ArchiveInput, app: BrowserSession) {
  await signIn(app, input.account.email, input.password, input.previous)
  await app.page.waitForURL(url => url.pathname !== "/login")
  await app.open("/reports")
  await app.page.getByTestId("archive-reports").waitFor()
  await app.page.getByTestId("archive-list").waitFor()
}

export function instant(report: Report, index: number) {
  const date = report.cycles[index]?.completed
  if (!date) throw new Failure("Cannot select an uncompleted archive")
  return date
}

export function article(page: Page, report: Report, index: number) {
  const at = instant(report, index)
  const formatted = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(at))
  const rows = page.getByTestId("archive-list").getByRole("article")
  return rows.filter({ hasText: at }).or(rows.filter({ hasText: formatted }))
}

export async function open(input: ArchiveInput & { selected: number }, app: BrowserSession) {
  await visit(input, app)
  await article(app.page, input.report, input.selected).getByRole("button", { name: "Open report" }).click()
  await app.page.getByTestId("archive-detail").waitFor()
  const success = app.page.getByTestId("archive-contributions")
  await success.or(app.page.getByTestId("archive-detail-error")).first().waitFor()
  return success.isVisible()
}

export async function displayed(page: Page) {
  await page.getByTestId("archives-loading").waitFor({ state: "hidden" })
  const list = page.getByTestId("archive-list")
  await list.or(page.getByTestId("archives-empty")).first().waitFor()
  return completions(list.getByRole("article"))
}

export async function completions(rows: Locator) {
  return (await rows.allInnerTexts()).map(row => {
    const date = row.match(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z/)?.[0]
    if (!date) throw new Failure("Unable to distinguish the displayed completion in " + row)
    return date
  })
}

export async function choose(control: Locator, value: string) {
  const labels = await control.locator("option").allTextContents()
  const matches = labels.filter(name => name === value || name.endsWith(" · " + value) || name.endsWith(": " + value))
  if (matches.length !== 1) throw new Failure("Expected an unambiguous choice for " + value + " among " + labels.join(", "))
  await control.selectOption({ label: matches[0]! })
}
