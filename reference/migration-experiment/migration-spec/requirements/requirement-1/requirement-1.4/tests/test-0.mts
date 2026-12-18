import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { availableProjects } from "../../../../support/contracts/admin.mts"
import { mixedProjectMemberships } from "../../../../support/fixtures/admin.mts"

export default defineTest(availableProjects, mixedProjectMemberships, ({ input }, session) => {
  const administered = input.account.authority.memberships
    .filter(m => m.roles.includes("administrator"))
    .map(m => m.tenant)
  for (const choices of [session.offered, session.selected, session.invitation, session.reports, session.opened]) {
    assert.deepEqual(new Set(choices), new Set(administered))
  }
})
