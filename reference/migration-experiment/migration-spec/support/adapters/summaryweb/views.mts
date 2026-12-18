import { views } from "../../contracts/summaryweb.mts"
import { summary, count, rows } from "./screen.mts"

export default summary(views, async ({ page }) => {
  await page.getByTestId("view-cross-tab-scope-dispatchAsset").click()
  const table = page.getByTestId("view-cross-tab-matrix").getByRole("table")
  const labels = await table.locator("th[data-view-value-id]").allInnerTexts()
  const totals = labels.map(view => ({ view: view.trim(), defects: 0 }))
  for (const row of await rows(table)) {
    const cells = await row.locator("td").allInnerTexts()
    for (const [index, column] of totals.entries()) column.defects += count(cells[index], column.view)
  }
  return totals
})
