import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { readGrant } from "../../../../../support/contracts/memberships.mts"
import { validGrants } from "../../../../../support/fixtures/memberships.mts"

const rank = (role: string) => role === "administrator" ? -1 : Number(role.split(":")[1])

export default defineTest(readGrant, validGrants, ({ input }, result) => {
  assert.ok(result.accepted)
  assert.deepEqual(result.grant.roles, input.roles.toSorted((a, b) => rank(a) - rank(b)))
})
