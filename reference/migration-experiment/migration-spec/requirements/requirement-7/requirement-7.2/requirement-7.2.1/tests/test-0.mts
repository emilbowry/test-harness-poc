import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { scan } from "../../../../../support/contracts/scan.mts"
import { repeatedSightings } from "../../../../../support/fixtures/scan.mts"

export default defineTest(scan, repeatedSightings, ({ chosen }, result) => {
  assert.equal(result.kind, "unique")
  assert.equal(result.id, chosen.id)
})
