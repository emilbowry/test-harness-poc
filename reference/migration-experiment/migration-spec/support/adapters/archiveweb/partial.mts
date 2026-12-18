import { partial } from "../../contracts/archiveweb.mts"
import { browserAdapter } from "../web/browser.mts"
import { article, detail, instant, services, visit } from "./ui.mts"
import { zipPdfs } from "./download.mts"

export default browserAdapter(partial, (input, load) => {
    let firstAttempt = true
    return services(input, load, request => {
      if (firstAttempt && detail.test(request.path) &&
        request.query.get("completedAt") === instant(input.report, input.unavailable)) {
        firstAttempt = false
        return Response.json({ message: "Archive temporarily unavailable" }, { status: 503 })
      }
      return undefined
    })
  },
  async (input, app, service) => {
    await visit(input, app)
    const page = app.page
    const bulk = page.getByRole("region", { name: "Bulk PDF export" })
    for (const index of input.report.cycles.keys()) {
      await article(page, input.report, index).getByRole("checkbox").check()
    }
    await bulk.getByRole("button", { name: "Prepare PDF export" }).click()
    const partial = bulk.getByRole("button", { name: /Download available PDFs/ })
    await partial.waitFor({ timeout: 12_000 })
    const available = await zipPdfs(page, partial)
    const previous = service.reads.length
    await bulk.getByRole("button", { name: "Retry failed reports" }).click()
    const complete = bulk.getByRole("button", { name: "Download ZIP" })
    await complete.waitFor({ timeout: 12_000 })
    const completed = await zipPdfs(page, complete)
    return { available, retried: service.reads.slice(previous), completed }
  })
