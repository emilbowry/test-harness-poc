import { recovery } from "../../contracts/dashboardweb.mts"
import { browserAdapter } from "../web/browser.mts"
import { cohort, openCohort } from "./cohort.mts"

export default browserAdapter(recovery,
  (input, load) => cohort(input, load, input),
  async (input, app, service) => {
    const dialog = await openCohort(input, app)
    const people = dialog.getByRole("listitem")
    const before = await people.allInnerTexts()
    const evict = dialog.getByRole("button", { name: "Evict all", exact: true })
    const confirm = dialog.getByRole("button", { name: "Confirm eviction", exact: true })
    await evict.click()
    await confirm.click()
    if (input.interruption === "unavailable") await dialog.getByRole("alert").waitFor()
    else await people.first().waitFor()
    const notices = await dialog.getByRole("status").allInnerTexts()
    const successDuringInterruption = notices.some(message => /eviction completed|success/i.test(message))
    const reconciled = await people.allInnerTexts()
    if (await evict.isVisible()) await evict.click()
    await confirm.click()
    await dialog.getByText(/No active cohort members|no longer has an active cohort/i).waitFor()
    return { before, reconciled, successDuringInterruption, attempts: service.commands, after: await people.allInnerTexts() }
  })
