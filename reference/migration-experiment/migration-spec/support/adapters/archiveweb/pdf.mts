import { pdf } from "../../contracts/archiveweb.mts"
import { browserAdapter } from "../web/browser.mts"
import { open, services } from "./ui.mts"
import { exportPdf } from "./download.mts"

export default browserAdapter(pdf, (input, load) => services(input, load),
  async (input, app) => {
    await open(input, app)
    return exportPdf(app.page)
  })
