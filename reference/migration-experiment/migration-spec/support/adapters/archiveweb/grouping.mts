import { grouping } from "../../contracts/archiveweb.mts"
import { browserAdapter } from "../web/browser.mts"
import { open, services } from "./ui.mts"

export default browserAdapter(grouping, (input, load) => services(input, load),
  async (input, app) => {
    await open(input, app)
    const axis = app.page.getByTestId("completed-workflow-axis")
    await axis.getByTestId("completed-workflow-axis-component").click()
    return (await axis.getByRole("button", { pressed: true }).innerText()).trim()
  })
