import { hierarchy } from "../../contracts/summaryweb.mts"
import { browserAdapter } from "../web/browser.mts"
import { reports, visit } from "../dashboardweb/shared.mts"
import { metric, value } from "./screen.mts"
import { Failure } from "../../interfaces.mts"

export default browserAdapter(hierarchy, (input, load) => reports(input, load), async (input, app) => {
  const { page } = app
  const dashboard = input.surface === "dashboard"
  await visit(input, app, dashboard ? "/dashboard" : "/summary-reports")
  await page.getByTestId("stat_card").first().waitFor()
  const trigger = page.getByTestId("hierarchy_filter_trigger").getByRole("button")
  const tree = page.getByRole("tree", { name: "Hierarchy" })
  const parent = input.fleet
    ? tree.getByText(input.fleet, { exact: true }).locator("xpath=ancestor::*[@role='treeitem'][1]")
    : tree
  const item = parent.getByText(input.asset, { exact: true })
  await trigger.click()
  await tree.waitFor()
  const text = await tree.innerText()
  const occurrences = await item.count()
  if (occurrences !== 1) throw new Failure("Found " + occurrences + " choices for " + input.asset + " under the requested path")
  await trigger.click()
  async function toggle() {
    await trigger.click()
    await item.click()
    await trigger.click()
    await tree.waitFor({ state: "hidden" })
  }
  const visible = async () => {
    if (!dashboard) {
      // Both pages support searching for a view within the current selection.
      // Read the result for each unique marker, independently of export support.
      const label = await metric(page, "Inspections").isVisible() ? "Inspections" : "Workflows"
      const count = await value(page, label)
      const search = page.getByPlaceholder("Search report scope")
      const markers = []
      for (const view of new Set(input.report.cycles.map(cycle => cycle.view))) {
        await search.fill(view)
        markers.push({ view, count: await value(page, label) })
      }
      await search.clear()
      return { count, views: [], board: [], markers }
    }
    const views = await page.getByTestId("issue_list_row").allInnerTexts()
    await page.getByTestId("dashboard-view-kanban").click()
    await page.getByTestId("kanban_board").waitFor()
    const board = await page.locator('[data-testid^="kanban_card_"]').allInnerTexts()
    await page.getByTestId("dashboard-view-table").click()
    return { count: views.length, views, board, markers: [] }
  }
  const before = await visible()
  await toggle()
  const excluded = await visible()
  await toggle()
  const restored = await visible()
  return { occurrences, tree: text, before, excluded, restored }
})
