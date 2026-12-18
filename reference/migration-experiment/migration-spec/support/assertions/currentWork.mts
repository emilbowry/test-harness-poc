import assert from "node:assert/strict"
import type { z } from "zod"
import type { filteredSurface, ExportRow } from "../contracts/androidExport.mts"

export function currentWork(input: z.infer<typeof filteredSurface.input>,
  observed: z.infer<typeof filteredSurface.output>) {
  assert.equal(observed.format, input.format)
  assert.deepEqual(new Set(observed.initialRows), new Set(input.scene.findings.map(item => item.id)))
  assert.ok(observed.filteredRows.includes(input.visible))
  assert.ok(!observed.filteredRows.includes(input.pending), "The filter must hide pending work")
  const { rows } = observed.snapshot
  assert.equal(rows.length, input.scene.findings.length)
  for (const finding of input.scene.findings) {
    const row = rows.find(row => row.note === finding.note)
    assert.ok(row, "Missing exported finding " + finding.id)
    assert.match(row.status, finding.id === input.pending ? /pending/i : /saved/i)
  }
}

const compact = (text: string) => text.replace(/\s+/gu, " ").trim()
function literal(text: string) { return text.replace(/[.*+?^$()|[\]\\]/g, "\\$&") }
function contains(text: string, phrase: string) {
  return new RegExp("(?<![\\p{L}\\d])" + literal(compact(phrase)) + "(?![\\p{L}\\d])", "u").test(text)
}

// Locate each contribution independently of the order in which a renderer printed it.
// The supplied fixtures have unique item labels, including labels ending in 1 and 10.
export function pdfContributions(document: string, rows: ExportRow[]) {
  const text = compact(document)
  const starts = rows.map(row => {
    const start = text.search(new RegExp(literal(compact(row.item)) + "(?![\\p{L}\\d])", "u"))
    assert.ok(start >= 0, "Missing PDF contribution " + row.item)
    return { start, row }
  }).sort((a, b) => a.start - b.start)
  return starts.map(({ start, row }, index) => {
    const body = text.slice(start + compact(row.item).length, starts[index + 1]?.start)
    for (const value of [row.status, row.note]) assert.ok(contains(body, value), "Wrong content for " + row.item)
    return { row, body }
  })
}

// The export process uses UTC. Accept ISO or a localised date and clock at the
// precision of the sample instants. Compare the date and time in the same record.
export function printedInstant(text: string, iso: string) {
  if (text.includes(iso)) return true
  const date = new Date(iso)
  const format = (locale: string, options: Intl.DateTimeFormatOptions) =>
    compact(new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(date))
  const dates = [iso.slice(0, 10)]
  const times = [iso.slice(11, 16)]
  for (const locale of ["en-GB", "en-US"]) {
    for (const dateStyle of ["medium", "long", "short"] as const) dates.push(format(locale, { dateStyle }))
    dates.push(format(locale, { year: "numeric", month: "2-digit", day: "2-digit" }))
    times.push(format(locale, { timeStyle: "short" }))
  }
  const normalized = compact(text).replace(/\bSept\b/g, "Sep")
  const dateChoice = dates.map(value => literal(value.replace(/\bSept\b/g, "Sep"))).join("|")
  const timeChoice = times.map(literal).join("|")
  return new RegExp("(?<!\\d)(?:" + dateChoice + ")(?:T|,? (?:at )?)(?:" + timeChoice +
    ")(?::00)?(?![:\\d]| ?[ap]m\\b)", "i").test(normalized)
}

export function pdfFields(row: ExportRow, body: string) {
  for (const field of ["phase", "severity", "location", "author"] as const) {
    assert.ok(contains(body, row[field]), "Wrong " + field + " for " + row.item)
  }
  const quantity = literal(String(row.quantity)) + "(?:\\.0+)?(?![.\\d])"
  assert.match(body, new RegExp("(?:quantity|qty|×|x)\\s*[:=]?\\s*" + quantity +
    "|(?<![.\\d])" + quantity + "\\s*(?:×|x)\\b", "i"), "Wrong quantity for " + row.item)
  assert.ok(printedInstant(body, row.createdAt), "Wrong timestamp for " + row.item)
}
