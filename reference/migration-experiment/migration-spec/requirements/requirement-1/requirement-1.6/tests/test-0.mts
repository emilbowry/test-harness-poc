import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { adminTraffic } from "../../../../support/contracts/admin.mts"
import { requestHistories } from "../../../../support/fixtures/admin.mts"

export default defineTest(adminTraffic, requestHistories, ({ input }, traffic) => {
  const discovery = traffic.filter(r => r.path === "/me")
  const roster = traffic.filter(r => r.path.endsWith("/memberships"))
  assert.ok(discovery.length >= (input.retry === "discovery" ? 2 : 1))
  assert.ok(roster.length >= (input.retry === "project" ? 2 : 1))
  for (const request of traffic) {
    const scoped = /^\/(tenants|projects)\//.test(request.path)
    if (scoped) assert.ok(request.authenticated)
    assert.equal(request.role, scoped ? "administrator" : null)
  }
})
