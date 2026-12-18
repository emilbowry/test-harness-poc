import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { work } from "../../../../../support/contracts/work.mts"
import { mixedWorkerRequests } from "../../../../../support/fixtures/work.mts"

export default defineTest(work, mixedWorkerRequests, ({ input, grant }, results) => {
  const request = input.actions[0]!
  const role = request.selected[0]
  const result = results[0]!
  if (role?.startsWith("worker:") && grant.roles.includes(role)) {
    assert.ok(result.writes.some(write => write.id === request.datum))
    assert.ok(result.writes.every(write => "worker:" + write.stage === role))
  } else {
    assert.equal(result.status, 403)
    assert.equal(result.writes.length, 0)
  }
})
