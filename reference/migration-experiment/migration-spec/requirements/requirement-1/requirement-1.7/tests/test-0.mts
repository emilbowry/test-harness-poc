import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { work } from "../../../../support/contracts/work.mts"
import { workerRequests } from "../../../../support/fixtures/work.mts"

export default defineTest(work, workerRequests, ({ grant, input }, results) => {
  const role = input.actions[0]!.selected[0]
  const allowed = role?.startsWith("worker:") && grant.roles.includes(role)
  const result = results[0]!
  if (allowed) {
    assert.ok(result.writes.length)
    for (const write of result.writes) assert.equal("worker:" + write.stage, role)
  } else {
    assert.equal(result.status, 403)
    assert.equal(result.writes.length, 0)
  }
})
