import { photographs } from "../../contracts/archiveweb.mts"
import { browserAdapter } from "../web/browser.mts"
import { Failure } from "../../interfaces.mts"
import { open, services } from "./ui.mts"

export default browserAdapter(photographs, (input, load) => services(input, load, request => {
    const digest = request.path.match(/^\/evidence\/([0-9a-f]+)\.png$/)?.[1]
    if (!digest) return
    const image = input.images[digest]
    return image ? new Response(Uint8Array.from(Buffer.from(image, "base64")), { headers: { "content-type": "image/png" } })
      : new Response(null, { status: 404 })
  }),
  async (input, app) => {
    await open(input, app)
    const { page } = app
    const digest = input.report.cycles[input.selected]!.findings[0]!.photos[input.start]!
    const image = page.locator('img[src$="/' + digest + '.png"]')
    await page.getByRole("button", { name: /^Open evidence /i }).filter({ has: image }).click()
    const gallery = page.getByRole("dialog", { name: "Evidence photos" })
    const current = async () => {
      const image = gallery.locator("img")
      await image.waitFor()
      const url = await image.evaluate(async element => {
        if (!(element instanceof HTMLImageElement)) return null
        try { await element.decode() } catch { return null }
        return element.currentSrc
      })
      const digest = url && new URL(url).pathname.match(/^\/evidence\/([0-9a-f]+)\.png$/)?.[1]
      if (!digest) throw new Failure("The gallery did not display readable evidence")
      return digest
    }
    const opened = await current()
    const seen = []
    for (const key of input.keys) {
      await page.keyboard.press(key)
      seen.push(await current())
    }
    await page.keyboard.press("Escape")
    await gallery.waitFor({ state: "hidden" })
    return { opened, seen, dismissed: !await gallery.isVisible() }
  })
