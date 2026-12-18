import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { administration } from "../../../../../support/contracts/directory.mts"
import { mixedAuthorities } from "../../../../../support/fixtures/directory.mts"

export default defineTest(administration, mixedAuthorities, ({ input, grant }, result) => {
  const administrator = grant.roles.includes("administrator") && input.selection[0] === "administrator"
  assert.equal(result.status >= 200 && result.status < 300, administrator)
  assert.equal(result.members.some(m => m.subject === grant.subject && m.tenant === grant.tenant), administrator)
})
