import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { heading } from "../../../../support/contracts/reportdata.mts"
import { nestedHeadings } from "../../../../support/fixtures/reportdata.mts"

export default defineTest(heading, nestedHeadings, ({ containers, dispatch }, title) => {
  for (const name of containers) assert.ok(!title.includes(name))
  let from = 0
  for (const name of dispatch) {
    const index = title.indexOf(name, from)
    assert.ok(index >= from, "Missing or out-of-order dispatch element " + name)
    from = index + name.length
  }
})
