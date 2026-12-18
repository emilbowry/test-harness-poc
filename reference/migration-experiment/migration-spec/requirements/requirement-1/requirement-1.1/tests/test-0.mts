import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { readGrant } from "../../../../support/contracts/memberships.mts"
import { grantSizes } from "../../../../support/fixtures/memberships.mts"

export default defineTest(readGrant, grantSizes, ({ input: { roles } }, result) => {
  const size = roles.length
  assert.equal(result.accepted, size >= 1 && size <= 16 && size === new Set(roles).size)
})
