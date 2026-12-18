import { exact } from "../../contracts/archiveweb.mts"
import { browserAdapter } from "../web/browser.mts"
import { detail, open, services } from "./ui.mts"
import { exportPdf } from "./download.mts"

export default browserAdapter(exact, (input, load) => services(input, load, (request, api) => {
    if (input.substitute !== null && detail.test(request.path)) return Response.json(api.cycles[input.substitute]!.delivery)
    return undefined
  }),
  async (input, app, service) => {
    const readable = await open(input, app)
    const text = readable ? await exportPdf(app.page) : null
    return { requests: service.reads, text }
  })
