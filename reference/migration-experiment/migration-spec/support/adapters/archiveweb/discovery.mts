import { discovery } from "../../contracts/archiveweb.mts"
import { browserAdapter } from "../web/browser.mts"
import { choose, displayed, services, visit } from "./ui.mts"

export default browserAdapter(discovery, (input, load) => services(input, load, undefined, 2),
  async (input, app) => {
    await visit(input, app)
    const page = app.page
    await page.getByRole("searchbox", { name: "Search reports" }).fill(input.search)
    const text = await displayed(page)
    await page.getByLabel("Completed from (UTC)").fill(input.from)
    const lower = await displayed(page)
    await page.getByLabel("Completed through (UTC)").fill(input.through)
    const interval = await displayed(page)
    await choose(page.getByLabel("Asset or hierarchy"), input.asset)
    const asset = await displayed(page)
    await choose(page.getByLabel("View or inspection type"), input.view)
    return { text, lower, interval, asset, view: await displayed(page) }
  })
