import { confirmation } from "../../contracts/dashboardweb.mts"
import { browserAdapter } from "../web/browser.mts"
import { cohort, openCohort } from "./cohort.mts"

export default browserAdapter(confirmation, (input, load) => cohort(input, load), async (input, app, service) => {
  const dialog = await openCohort(input, app)
  const choose = dialog.getByRole("button", { name: input.action === "evict" ? "Evict all" : "Force close", exact: true })
  const confirm = dialog.getByRole("button", { name: input.action === "evict" ? "Confirm eviction" : "Confirm close", exact: true })
  await choose.click()
  await confirm.waitFor()
  const before = [...service.commands]
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click()
  await choose.waitFor()
  const cancelled = [...service.commands]
  await choose.click()
  await confirm.click()
  await dialog.getByRole("status").first().waitFor()
  return { before, cancelled, sent: service.commands }
})
