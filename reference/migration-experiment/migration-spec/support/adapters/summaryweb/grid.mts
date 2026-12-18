import { grid } from "../../contracts/summaryweb.mts"
import { summary, count } from "./screen.mts"

export default summary(grid, async ({ page }) => {
  const heatmap = page.getByRole("group", { name: "Vehicle grid" })
  await heatmap.waitFor()
  const cells = await heatmap.locator(":scope > div").allInnerTexts()
  return cells.map(text => ({
    cell: count(text.match(/Grid\s+(\d+)/)?.[1], "Grid position"),
    defects: count(text.match(/Defects:\s*(\d+)/)?.[1], "Cell count"),
  }))
})
