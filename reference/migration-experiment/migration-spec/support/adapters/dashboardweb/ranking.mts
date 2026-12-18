import { ranking } from "../../contracts/dashboardweb.mts"
import { browserAdapter } from "../web/browser.mts"
import { reports, visit } from "./shared.mts"

export default browserAdapter(ranking, (input, load) => reports(input, load), async (input, app) => {
  await visit(input, app, "/summary-reports")
  const { page } = app
  const section = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Recurring Defects", exact: true }),
  }).last()
  const table = section.getByRole("table")
  await table.waitFor()
  await page.getByTestId("hierarchy_filter_trigger").click()
  const tree = page.getByRole("tree", { name: "Hierarchy" })
  await tree.getByText(input.excluded, { exact: true }).click()
  await page.getByTestId("hierarchy_filter_trigger").click()
  const rows = []
  for (const row of await table.locator("tbody tr").all()) {
    const cells = await row.getByRole("cell").allInnerTexts()
    rows.push({ asset: cells[0] ?? "", defect: cells[2] ?? "", count: Number(cells[3]) })
  }
  return rows
})
