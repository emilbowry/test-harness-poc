import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import { androidExport, type WorkbookInspection } from "../../contracts/androidExport.mts"
import { answer } from "../../interfaces.mts"
import { workbook } from "../reportdata/workbook.mts"

const columns = new Map([
  ["item", "item"], ["finding", "item"], ["quantity", "quantity"], ["qty", "quantity"],
  ["phase", "phase"], ["stage", "phase"], ["severity", "severity"], ["status", "status"],
  ["location", "location"], ["author", "author"], ["witness", "author"],
  ["notes", "note"], ["note", "note"], ["created", "createdAt"], ["timestamp", "createdAt"],
])

// Resolve columns by their captions in each sheet, then group the visible cells by row.
// The shared string dictionary by itself says nothing about a contribution's owner.
export function inspectWorkbook(bytes: Uint8Array): WorkbookInspection {
  const sheets = workbook(bytes)
  const rows: WorkbookInspection["rows"] = []
  for (const sheet of sheets) {
    let headings = new Map<string, string>()
    const byRow = Map.groupBy(sheet.cells, cell => cell.reference.replace(/^[a-z]+/i, ""))
    for (const cells of byRow.values()) {
      const column = (reference: string) => reference.replace(/\d+$/, "")
      const labels = new Map<string, string>()
      for (const cell of cells) {
        const key = columns.get(cell.text.toLowerCase().trim())
        if (key) labels.set(column(cell.reference), key)
      }
      if (new Set(labels.values()).has("item") && new Set(labels.values()).has("phase")) {
        headings = labels
        continue
      }
      const values: WorkbookInspection["rows"][number] = {}
      for (const cell of cells) {
        const key = headings.get(column(cell.reference))
        if (!key || !cell.text && !cell.formula) continue
        const type = cell.formula ? "formula" : cell.textCell ? "text" : cell.numeric ? "number" : "other"
        values[key] = { type, value: type === "text" ? cell.text.replace(/^'(?=[=+@-])/, "") : cell.text }
      }
      if (values.item && Object.keys(values).length > 1) rows.push(values)
    }
  }
  return { sheets: sheets.map(sheet => sheet.name), rows }
}

export default defineAdapter(androidExport, ({ snapshot }, load) => {
  const render = load().fn("render")
  const document = JSON.stringify({ ...snapshot, rows: snapshot.rows.map(row => ({
    ...row, photos: row.photos.map(photo => [...Buffer.from(photo, "base64")]),
  })) })
  const response = answer(z.string(), render(JSON.stringify({ document })), "Current work workbook")
  const { bytes } = answer(z.object({ bytes: z.array(z.int().min(0).max(255)) }),
    JSON.parse(response), "Current work workbook bytes")
  return { result: "completed" as const, shareCalls: [], workbook: inspectWorkbook(Uint8Array.from(bytes)) }
})
