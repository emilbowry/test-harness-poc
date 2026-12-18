import { workbook } from "../../contracts/summaryweb.mts"
import { summary, download } from "./screen.mts"
import { workbook as readBook } from "../reportdata/workbook.mts"

export default summary(workbook, async ({ page }) => {
  const bytes = await download(page, "XLSX")
  const sheets = readBook(bytes)
  const cells = sheets.flatMap(sheet => sheet.cells)
  return {
    analyses: sheets.filter(sheet => /Trend|Ranking|Severity|Cross-Tab|Rework|Spatial|Hotspot/i.test(sheet.name)
      && sheet.cells.some(cell => !cell.textCell && !cell.formula && cell.text.trim() !== "")).length,
    text: cells.filter(cell => cell.textCell && !cell.formula).map(cell => cell.text.replace(/^'(?=[=+@-])/, "")),
    formulae: cells.filter(cell => cell.formula).map(cell => cell.text),
  }
})
