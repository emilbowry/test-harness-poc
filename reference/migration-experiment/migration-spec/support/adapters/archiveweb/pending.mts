import { pending } from "../../contracts/archiveweb.mts"
import { browserAdapter } from "../web/browser.mts"
import { menu } from "../web/browser.mts"
import { delayed, displayed, visit } from "./ui.mts"

export default browserAdapter(pending, delayed,
  async (input, app, service) => {
    await visit(input, app)
    const { page } = app
    const query = page.getByRole("searchbox", { name: "Search reports" })
    try {
      await query.fill(input.initial)
      await service.waitUntilHeld()
      if (input.other) {
        const options = await menu(page, page.getByTestId("project_scope_bar").getByRole("combobox"))
        await options.filter({ hasText: input.projects[input.other.project]! }).click()
      } else {
        await query.fill(input.next)
      }
      const before = await displayed(page)
      service.release()
      // The browser may have aborted the old request. Flush its network and
      // rendering work before observing the replacement list a second time.
      await page.waitForLoadState("networkidle")
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
      return { before, after: await displayed(page) }
    } finally {
      service.release()
    }
  })
