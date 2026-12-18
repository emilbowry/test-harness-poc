import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { readGrant } from "../../../../../support/contracts/memberships.mts"
import { stageSpellings } from "../../../../../support/fixtures/memberships.mts"

export default defineTest(readGrant, stageSpellings, ({ stage }, result) => {
  const valid = /^(0|[1-9][0-9]*)$/.test(stage) && BigInt(stage) <= 9007199254740991n
  assert.equal(result.accepted, valid)
})
