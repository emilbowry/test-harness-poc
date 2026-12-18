import assert from "node:assert/strict"
import type { z } from "zod"
import type { Cycle } from "../contracts/reportdata.mts"
import type { hierarchy } from "../contracts/summaryweb.mts"

// Match records by their visible inspection markers. The route and completion
// in the fixture determine which records the test expects to see.
export function visible(rows: z.infer<typeof hierarchy.output>["before"], cycles: Cycle[]) {
  assert.equal(rows.count, cycles.length)
  const completed = cycles.filter(cycle => cycle.completed)
  assert.deepEqual(rows.markers.flatMap(({ view, count }) => Array.from({ length: count }, () => view)).sort(),
    completed.map(cycle => cycle.view).sort())
  const open = cycles.filter(cycle => !cycle.completed)
  for (const displayed of [rows.views, rows.board]) {
    assert.equal(displayed.length, open.length)
    for (const cycle of open) assert.equal(displayed.filter(row => row.includes(cycle.view)).length, 1)
  }
}
