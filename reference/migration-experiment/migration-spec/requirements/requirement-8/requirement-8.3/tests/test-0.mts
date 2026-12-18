import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { grouping } from "../../../../support/contracts/archiveweb.mts"
import { views } from "../../../../support/fixtures/archiveweb.mts"

export default defineTest(grouping, views, (_, label) => {
  assert.equal(label, "By snag")
})
