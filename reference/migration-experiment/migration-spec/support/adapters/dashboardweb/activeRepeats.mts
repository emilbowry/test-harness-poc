import { activeRepeats } from "../../contracts/dashboardweb.mts"
import { browserAdapter } from "../web/browser.mts"
import { reports, visit } from "./shared.mts"

export default browserAdapter(activeRepeats, (input, load) => reports(input, load), async (input, app) => {
  await visit(input, app, "/dashboard")
  const rows = app.page.getByRole("button", { name: /^Open / })
  await rows.first().waitFor()
  await app.page.getByText(/Checking prior snag occurrences/i).waitFor({ state: "hidden" })
  const displayed = []
  for (const row of await rows.all()) {
    const label = await row.getAttribute("aria-label") ?? ""
    const count = Number(label.match(/(\d+)\s+repeat snags?/i)?.[1] ?? 0)
    displayed.push({ label, count })
  }
  return displayed
})
