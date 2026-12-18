import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { scan } from "../../../../support/contracts/scan.mts"
import { conflicts } from "../../../../support/fixtures/scan.mts"

export default defineTest(scan, conflicts, ({ matching }, result) => {
  assert.equal(result.kind, "ambiguous")
  assert.deepEqual(new Set(result.ids), new Set(matching.map(c => c.id)))
})
