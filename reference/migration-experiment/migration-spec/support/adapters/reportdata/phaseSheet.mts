import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import { phaseSheet } from "../../contracts/reportdata.mts"
import { answer, Failure, record } from "../../interfaces.mts"
import { tree } from "./dataset.mts"
import { workbook } from "./workbook.mts"

export default defineAdapter(phaseSheet, (input, load) => {
  const { workflow, configuration } = tree(load, input)
  const ops = load()
  const dataset = record(ops.fn("dataset")(workflow, configuration), "Report data")
  const model = record(ops.fn("model")(dataset), "Archive report")
  const tables = answer(z.array(z.unknown()), ops.fn("tables")(model), "Workbook tables")
  const bytes = answer(z.instanceof(Uint8Array), ops.fn("workbook")(tables), "Workbook download")
  const phases = workbook(bytes).find(sheet => /\b(phase|stage)s?\b/i.test(sheet.name))
  if (!phases) throw new Failure("Missing phase worksheet")
  return phases.cells.map(cell => cell.text)
})
