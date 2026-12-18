import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { scan } from "../../../../support/contracts/scan.mts"
import { unknownMarkings } from "../../../../support/fixtures/scan.mts"

export default defineTest(scan, unknownMarkings, (_, result) => {
  assert.equal(result.kind, "noMatch")
})
