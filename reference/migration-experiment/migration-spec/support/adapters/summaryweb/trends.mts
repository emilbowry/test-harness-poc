import { trends } from "../../contracts/summaryweb.mts"
import { summary, count } from "./screen.mts"
import { Failure } from "../../interfaces.mts"

export default summary(trends, async ({ page }) => {
  await page.getByTestId("historical-trends-mode-completion").click()
  const chart = page.getByTestId("historical-trends-chart")
  await chart.waitFor()
  await chart.locator('[data-testid^="historical-trends-hit-"]').first().waitFor({ state: "attached" })
  const periods = await chart.locator('[data-testid^="historical-trends-hit-"]').count()
  await chart.focus()
  const tooltip = page.getByTestId("historical-trends-tooltip")
  const results = []
  for (let i = 0; i < periods; i++) {
    if (i > 0) await chart.press("ArrowRight")
    const caption = await tooltip.locator("strong").innerText()
    const date = Date.parse(caption.replace(/\s*\(UTC\)$/, "") + " UTC")
    if (!Number.isFinite(date)) throw new Failure("Unknown trend period " + caption)
    const text = await tooltip.innerText()
    results.push({ day: new Date(date).toISOString().slice(0, 10),
      inspections: count(text.match(/Completed inspections:\s*(\d+)/i)?.[1], "Inspections in period"),
      defects: count(text.match(/Defects:\s*(\d+)/i)?.[1], "Defects in period") })
  }
  return results
})
