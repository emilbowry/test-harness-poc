import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { confirmation } from "../../../../support/contracts/dashboardweb.mts"
import { choices } from "../../../../support/fixtures/dashboardweb.mts"

export default defineTest(confirmation, choices, ({ input }, requests) => {
  assert.equal(requests.before.length, 0)
  assert.equal(requests.cancelled.length, 0)
  assert.deepEqual(requests.sent, [{ project: input.report.project, workflow: 0, action: input.action }])
})
