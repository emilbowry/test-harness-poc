import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { administration } from "../../../../../support/contracts/directory.mts"
import { authorities } from "../../../../../support/fixtures/directory.mts"

export default defineTest(administration, authorities, ({ input, grant }, response) => {
  const authorised = input.selection[0] === "administrator" && grant.roles.includes("administrator")
  assert.equal(response.status, authorised ? 200 : 403)
  if (authorised) assert.ok(response.members.some(m => m.tenant === input.project && m.subject === grant.subject))
  else assert.equal(response.members.length, 0)
})
