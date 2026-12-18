import { pdf } from "../../contracts/summaryweb.mts"
import { summary, download } from "./screen.mts"
import { spawnSync } from "node:child_process"
import { Blocked, Failure } from "../../interfaces.mts"

export default summary(pdf, async ({ page, dashboardOpened }) => {
  const bytes = await download(page, "PDF")
  const result = spawnSync("pdftotext", ["-layout", "-", "-"], { input: bytes, encoding: "utf8", maxBuffer: 8 << 20 })
  if (result.error) throw new Blocked("Could not run the local PDF reader", { cause: result.error })
  if (result.status !== 0) throw new Failure("Unreadable Summary PDF " + result.stderr)
  const text = result.stdout.replace(/\f\s*$/, "")
  const pages = text.split("\f").map(contents => {
    const marker = /Page\s+(\d+)\s+of\s+(\d+)/i.exec(contents)
    return { page: marker ? Number(marker[1]) : null, total: marker ? Number(marker[2]) : null,
      content: contents.replace(marker?.[0] ?? "", "").replace(/\s+/g, " ").trim() }
  })
  return { pages, summaryTitle: /Summary\s+Reports?\b/i.test(text), dashboardOpened: dashboardOpened() }
})
