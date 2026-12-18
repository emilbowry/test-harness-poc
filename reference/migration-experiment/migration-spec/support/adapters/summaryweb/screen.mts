import { readFile } from "node:fs/promises"
import type { Locator, Page } from "playwright-core"
import type { Contract } from "../../specification.mts"
import { Failure } from "../../interfaces.mts"
import type { Query } from "../../contracts/summaryweb.mts"
import { administration } from "../web/accounts.mts"
import { browserAdapter, menu, signIn } from "../web/browser.mts"
import { reportApi } from "../reportdata/api.mts"

type Archive = ReturnType<typeof reportApi>
type Summary = { page: Page, archive: Archive, dashboardOpened: () => boolean }

function setup(input: Query, load: Parameters<typeof reportApi>[0]) {
  const archive = reportApi(load, input.report)
  const api = administration(load, input, request => archive.respond(request))
  return { ...api, archive }
}

export function summary<O>(contract: Contract<Query, O>, read: (context: Summary) => Promise<O>) {
  return browserAdapter(contract, setup, async (input, app, service) => {
    const { page } = app
    let dashboardOpened = false
    page.on("framenavigated", frame => {
      if (frame === page.mainFrame() && new URL(frame.url()).pathname === "/dashboard") dashboardOpened = true
    })
    await signIn(app, input.account.email, input.password)
    await page.getByTestId("login_card").waitFor({ state: "hidden" })
    await app.open("/summary-reports")
    const ready = page.getByTestId("stat_card").first()
    await ready.waitFor()
    // The earlier report always included open inspections.
    const toggle = page.getByRole("switch", { name: "Include in-progress" })
    if (input.includeOpen && await toggle.isVisible()) {
      await toggle.click()
      await page.getByRole("heading", { name: "Workflow Phase Breakdown" }).waitFor()
      await ready.waitFor()
    }
    const scope = page.getByRole("region", { name: "Summary report scope" })
    if (input.interval) {
      const options = await menu(page, scope.getByRole("combobox", { name: "Inspection Date Range" }))
      await options.filter({ hasText: "Custom" }).click()
      await scope.getByLabel("From", { exact: true }).fill(input.interval.from)
      await scope.getByLabel("To", { exact: true }).fill(input.interval.to)
    }
    await ready.waitFor()
    await app.shot("summary")
    return read({ page, archive: service.archive, dashboardOpened: () => dashboardOpened })
  })
}

export function count(text: string | undefined, metric = "Count") {
  if (text === undefined || !/^\d+$/.test(text.trim())) throw new Failure(metric + " was not displayed as a count: " + text)
  return Number(text.trim())
}
export function metric(page: Page, label: string) {
  return page.getByTestId("stat_card").and(page.locator('[aria-label="' + label + '"]'))
}
export async function value(page: Page, label: string) {
  return count(await metric(page, label).getByTestId("stat_card_value").innerText(), label)
}
export async function details(page: Page, label: string) {
  return metric(page, label).getByTestId("stat_card_sub_values").innerText()
}
export async function rows(table: Locator) {
  await table.waitFor()
  return table.locator("tbody tr").filter({ has: table.page().locator("td") }).all()
}
export async function ranked({ page, archive }: Summary) {
  await page.getByTestId("asset-ranking-scope-dispatchAsset").click()
  const table = page.getByRole("table").filter({ has: page.getByRole("columnheader", { name: "Total Defects", exact: true }) })
  const heading = table.getByRole("columnheader", { name: "Total Defects", exact: true })
  const total = await heading.evaluate(cell => (cell as HTMLTableCellElement).cellIndex)
  const results = []
  for (const row of await rows(table)) {
    const cells = row.locator("td")
    const asset = (await cells.first().locator("div > div").first().innerText()).split("\n")[0]!.trim()
    const defects = count(await cells.nth(total).innerText(), "Ranked total")
    const expand = row.getByRole("button", { name: /reports for/i })
    if (await expand.isVisible() && await expand.getAttribute("aria-expanded") !== "true") await expand.click()
    const destinations = []
    for (const link of await row.getByRole("link").all()) {
      const address = new URL(await link.getAttribute("href") ?? "", page.url())
      const workflow = address.searchParams.get("workflow")
      const instant = Date.parse(address.searchParams.get("completedAt") ?? "")
      const found = archive.cycles.find(item => item.workflow === workflow &&
        item.cycle.completed && Date.parse(item.cycle.completed) === instant)
      if (address.origin !== new URL(page.url()).origin || address.pathname !== "/reports" || !found?.cycle.completed) {
        throw new Failure("Archive link does not address a supplied completed inspection: " + address.href)
      }
      destinations.push({ asset: found.cycle.asset, branch: found.cycle.branch, completed: found.cycle.completed })
    }
    results.push({ asset, defects, destinations })
  }
  return results
}
export async function download(page: Page, format: "XLSX" | "PDF") {
  const [file] = await Promise.all([
    page.waitForEvent("download", { timeout: 12_000 }),
    page.getByRole("button", { name: "Export " + format, exact: true }).click(),
  ])
  if (await file.failure()) throw new Failure("Could not download " + format)
  return readFile(await file.path())
}
