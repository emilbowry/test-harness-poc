import { history } from "../../contracts/dashboardweb.mts"
import { BuildError, Failure } from "../../interfaces.mts"
import { browserAdapter } from "../web/browser.mts"
import { reports, visit } from "./shared.mts"

export default browserAdapter(history, (input, load) => reports(input, load), async (input, app, service) => {
  const selected = service.cycles[input.selected]
  if (!selected?.cycle.completed) throw new BuildError("History requires a completed inspection")
  const params = new URLSearchParams({ workflow: selected.workflow, completedAt: selected.cycle.completed })
  await visit(input, app, "/reports?" + params)
  const { page } = app
  const detail = page.getByTestId("archive-contributions")
  await detail.waitFor()
  const badge = detail.getByRole("button", { name: /^Repeat\s*\(/i }).first()
  await badge.waitFor()
  const count = (await badge.innerText()).match(/\d+/)?.[0]
  if (!count) throw new Failure("The prior inspection count was not visible")
  await badge.click()
  const panel = page.getByRole("dialog", { name: /prior snag occurrences/i })
  await panel.waitFor()
  const links = []
  for (const row of await panel.getByRole("listitem").filter({ has: page.getByRole("link", { name: /report completed/i }) }).all()) {
    const href = await row.getByRole("link", { name: /report completed/i }).getAttribute("href")
    if (!href) throw new Failure("Prior report cannot be opened")
    const url = new URL(href, page.url())
    const completed = url.searchParams.get("completedAt") ?? ""
    const cycleIndex = service.cycles.findIndex(item => url.pathname === "/reports" &&
      item.workflow === url.searchParams.get("workflow") && item.cycle.completed === completed)
    const load = row.getByRole("button", { name: /load evidence photos/i })
    const photos: string[] = []
    if (await load.isVisible()) {
      await load.click()
      const evidence = row.getByRole("link", { name: /evidence photo/i })
      await evidence.first().waitFor()
      for (const link of await evidence.all()) {
        const target = await link.getAttribute("href")
        if (target) photos.push(new URL(target, page.url()).pathname.split("/").at(-1)!.replace(/\.png$/, ""))
      }
    }
    links.push({ cycleIndex, completed, photos })
  }
  return { count: Number(count), links }
})
