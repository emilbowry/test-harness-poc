import { selection } from "../../contracts/archiveweb.mts"
import { browserAdapter } from "../web/browser.mts"
import { article, completions, services, visit } from "./ui.mts"

export default browserAdapter(selection, (input, load) => services(input, load),
  async (input, app) => {
    await visit(input, app)
    const { page } = app
    const option = (index: number) => article(page, input.report, index).getByRole("checkbox")
    const selected = () => completions(page.getByTestId("archive-list").getByRole("article")
      .filter({ has: page.getByRole("checkbox", { checked: true }) }))
    const extra = option(input.order.at(-1)!)
    for (const index of input.order.slice(0, -1)) await option(index).check()
    const atLimit = await selected()
    if (await extra.isEnabled()) await extra.click()
    const attempted = await selected()
    await option(input.remove).uncheck()
    const removed = await selected()
    await extra.check()
    return { atLimit, attempted, removed, replaced: await selected() }
  })
