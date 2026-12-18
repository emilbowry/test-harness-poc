import { categories } from "../../contracts/summaryweb.mts"
import { summary, count, rows } from "./screen.mts"

export default summary(categories, async ({ page }) => {
  const legacy = page.getByText("Defect severity", { exact: true }).locator("xpath=ancestor::*[.//table][1]").getByRole("table")
  const table = page.getByRole("table", { name: / Severity$/ }).first().or(legacy).first()
  const result = []
  for (const row of await rows(table)) {
    const cells = await row.locator("th, td").allInnerTexts()
    const category = cells[0]!.trim()
    const [, low, medium, high] = cells
    result.push({ category, low: count(low), medium: count(medium), high: count(high) })
  }
  return result
})
