import { phases } from "../../contracts/summaryweb.mts"
import { summary } from "./screen.mts"

export default summary(phases, async ({ page }) => {
  const title = page.getByText(/^(Workflow phases|Workflow Phase Breakdown)$/i)
  const breakdown = title.locator('xpath=ancestor::*[.//*[@data-testid="bar_chart"]][1]')
  const chart = breakdown.getByRole("img", { name: "Bar chart" })
  await chart.waitFor()
  return chart.locator("[aria-label]").evaluateAll(rows =>
    rows.map(row => (row.getAttribute("aria-label") ?? "").replace(/:\s*\d+$/, "")))
})
