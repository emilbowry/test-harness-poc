import { spawnSync } from "node:child_process"
import { readFile } from "node:fs/promises"
import { unzipSync } from "fflate"
import type { Locator, Page } from "playwright-core"
import { Blocked, Failure } from "../../interfaces.mts"

export function textFromPdf(bytes: Uint8Array) {
  const pdf = spawnSync("pdftotext", ["-enc", "UTF-8", "-", "-"], {
    encoding: "utf8", input: bytes, maxBuffer: 8 * 1024 * 1024,
  })
  if (pdf.error?.message.includes("ENOENT")) throw new Blocked("PDF text extraction is unavailable")
  if (pdf.error) throw pdf.error
  if (pdf.status !== 0) throw new Failure("Unreadable archive PDF — " + pdf.stderr)
  return pdf.stdout.replace(/\s+/gu, " ").trim()
}

async function download(page: Page, control: Locator) {
  const [file] = await Promise.all([page.waitForEvent("download", { timeout: 12_000 }), control.click()])
  const path = await file.path()
  if (!path) throw new Failure("No file arrived for the requested export")
  return readFile(path)
}
export async function exportPdf(page: Page) {
  return textFromPdf(await download(page, page.getByRole("button", { name: "Export PDF", exact: true })))
}

export async function zipPdfs(page: Page, control: Locator) {
  const zip = await download(page, control)
  try {
    return Object.entries(unzipSync(zip)).filter(([name]) => /\.pdf$/i.test(name))
      .map(([, bytes]) => textFromPdf(bytes))
  } catch (error) {
    if (error instanceof Blocked || error instanceof Failure) throw error
    throw new Failure("Unreadable ZIP export", { cause: error })
  }
}
