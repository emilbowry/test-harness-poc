import { z } from "zod"
import { scene } from "./placement.mts"

const exportFormat = z.enum(["pdf", "spreadsheet"])
const shareOutcome = z.enum(["completed", "cancelled", "unavailable"])

const exportRow = z.object({
  item: z.string(),
  quantity: z.number(),
  phase: z.string(),
  severity: z.string(),
  status: z.string(),
  location: z.string(),
  createdAt: z.string(),
  author: z.string(),
  note: z.string(),
  photos: z.array(z.string()),
})

const exportSnapshot = z.object({
  title: z.string(),
  subtitle: z.string(),
  phase: z.string(),
  rows: z.array(exportRow),
})

const exportMode = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("export"),
    format: exportFormat,
    shareOutcome,
    unwritableDirectory: z.boolean(),
    cancelBeforeShare: z.boolean(),
  }),
  z.object({ kind: z.literal("renderPdf") }),
  z.object({ kind: z.literal("renderWorkbook") }),
])

const androidExportInput = z.object({
  snapshot: exportSnapshot,
  mode: exportMode,
})

const pdfInspection = z.object({
  validHeader: z.boolean(),
  pageCount: z.int().nonnegative(),
  pages: z.array(z.string()),
  text: z.string(),
  imageColours: z.array(z.tuple([z.number(), z.number(), z.number()])),
})

const workbookInspection = z.object({
  sheets: z.array(z.string()),
  rows: z.array(z.record(z.string(), z.object({
    value: z.string(), type: z.enum(["text", "number", "formula", "other"]),
  }))),
})

const shareInvocation = z.object({
  format: exportFormat,
  extension: z.string(),
  mimeType: z.string(),
  fileExists: z.boolean(),
  byteLength: z.int().nonnegative(),
})

const androidExportOutput = z.object({
  result: z.enum(["completed", "cancelled", "unavailable", "invalidPhoto", "coroutineCancelled"]),
  errorMessage: z.string().optional(),
  shareCalls: z.array(shareInvocation),
  pdf: pdfInspection.optional(),
  workbook: workbookInspection.optional(),
})

export const androidExport = {
  name: "Export Android Work Surface reports",
  input: androidExportInput,
  output: androidExportOutput,
}

export type ExportFormat = z.infer<typeof exportFormat>
export type ShareOutcome = z.infer<typeof shareOutcome>
export type ExportRow = z.infer<typeof exportRow>
export type ExportSnapshot = z.infer<typeof exportSnapshot>
export type AndroidExportInput = z.infer<typeof androidExportInput>
export type AndroidExportOutput = z.infer<typeof androidExportOutput>
export type PdfInspection = z.infer<typeof pdfInspection>
export type WorkbookInspection = z.infer<typeof workbookInspection>
export type ShareInvocation = z.infer<typeof shareInvocation>

export const filteredSurface = {
  name: "Export the current Work Surface with an active filter",
  input: z.object({
    scene, pending: z.string(), submittedAt: z.string(), visible: z.string(), format: exportFormat,
  }),
  output: z.object({
    initialRows: z.array(z.string()), filteredRows: z.array(z.string()),
    snapshot: exportSnapshot, format: exportFormat,
  }),
}

export const sharedReport = {
  name: "Share an export from a filtered Android Work Surface",
  input: filteredSurface.input,
  output: androidExportOutput.extend({ surface: filteredSurface.output }),
}
