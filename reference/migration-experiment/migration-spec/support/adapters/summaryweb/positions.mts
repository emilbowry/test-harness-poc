import { positions } from "../../contracts/summaryweb.mts"
import { summary, count, rows } from "./screen.mts"

export default summary(positions, async ({ page }) => {
  const table = page.getByRole("table", { name: "Defects by Car / Dispatch Position" })
  const counts = []
  for (const row of await rows(table)) {
    const values = await row.locator("td").allInnerTexts()
    counts.push(count(values[1], "Position count"))
  }
  return counts
})
