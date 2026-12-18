import { indicators } from "../../contracts/summaryweb.mts"
import { summary, count, details, value } from "./screen.mts"

export default summary(indicators, async ({ page }) => {
  if (await page.getByTestId("stat_card").and(page.locator('[aria-label="Workflows"]')).isVisible()) {
    return { completed: await value(page, "Completed"), open: await value(page, "In work"),
      defects: await value(page, "Defects"), high: null }
  }
  const inspections = await details(page, "Inspections")
  const progress = inspections.match(/(\d+)\s+in progress/i)
  const completed = (await details(page, "Clean Pass Rate")).match(/of\s+(\d+)\s+completed/i)
  return { completed: count(completed?.[1], "Completed"), open: count(progress?.[1], "In progress"),
    defects: await value(page, "Total Defects"), high: await value(page, "High Severity") }
})
