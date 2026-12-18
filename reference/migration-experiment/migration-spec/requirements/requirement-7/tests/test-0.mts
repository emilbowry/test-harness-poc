import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { scan } from "../../../support/contracts/scan.mts"
import { singleMarkings } from "../../../support/fixtures/scan.mts"

export default defineTest(scan, singleMarkings, ({ input }, actual) => {
  const [marking] = input.observations
  const owner = input.candidates.find(c => [c.name, c.nominal, ...c.aliases].some(key => key === marking))
  assert.ok(owner)
  assert.equal(actual.kind, "unique")
  assert.equal(actual.id, owner.id)
})
