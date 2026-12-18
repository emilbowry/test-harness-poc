import { details } from "../../contracts/dashboardweb.mts"
import { browserAdapter } from "../web/browser.mts"
import { cohort } from "./cohort.mts"
import { visit } from "./shared.mts"

export default browserAdapter(details, (input, load) => cohort(input, load), async (input, app, service) => {
  await visit(input, app, "/dashboard")
  const { page } = app
  await page.getByRole("button", { name: /^Open / }).click()
  const panel = page.getByRole("dialog", { name: /Active workflow/i })
  const work = panel.getByRole("region", { name: "Live workflow" }).getByRole("listitem")
  const members = panel.getByRole("region", { name: "Live cohort" }).getByRole("listitem")
  await work.first().waitFor()
  await members.first().waitFor()
  const before = await work.allInnerTexts()
  const participants = await members.allInnerTexts()
  service.settle()
  await panel.getByRole("button", { name: "Refresh details" }).click()
  await panel.getByText(/no longer listed as active/i).or(page.getByText(/No operational work matches/i)).first().waitFor()
  const manage = panel.getByRole("button", { name: "Inspect cohort" })
  return { before, participants, after: await work.allInnerTexts(), remaining: await members.allInnerTexts(),
    canManage: await manage.isVisible() && await manage.isEnabled() }
})
