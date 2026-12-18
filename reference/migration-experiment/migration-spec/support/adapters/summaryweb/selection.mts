import { selection } from "../../contracts/summaryweb.mts"
import { summary, ranked, value } from "./screen.mts"

export default summary(selection, async context => {
  const rows = await ranked(context)
  return { inspections: await value(context.page, "Inspections"), defects: await value(context.page, "Total Defects"),
    destinations: rows.flatMap(row => row.destinations) }
})
