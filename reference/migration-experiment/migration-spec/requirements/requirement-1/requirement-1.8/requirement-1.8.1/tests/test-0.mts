import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { capacity } from "../../../../../support/contracts/directory.mts"
import { withSpace } from "../../../../../support/fixtures/directory.mts"

export default defineTest(capacity, withSpace, ({ input }, observed) => {
  assert.ok(observed.status >= 200 && observed.status < 300)
  assert.ok(observed.grants.some(m => m.tenant === input.project && m.subject === input.applicant &&
    m.roles.includes("worker:" + input.stage)))
  const free = Array.from({ length: input.cap }, (_, slot) => slot).filter(slot => !input.occupied.includes(slot))
  assert.ok(free.length)
  assert.deepEqual(observed.slots, [free[0]])
  assert.equal(observed.submissions, 1)
})
