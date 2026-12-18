import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { publication } from "../../../../support/contracts/templates.mts"
import { drafts } from "../../../../support/fixtures/templates.mts"

export default defineTest(publication, drafts, ({ input }, observed) => {
  const submitted = observed.calls.at(-1)
  assert.ok(submitted)
  assert.equal(submitted.project, input.project)
  assert.equal(submitted.pin, observed.preparedPin)
  assert.deepEqual(submitted.path, [input.project, input.unit, input.vehicle])
  assert.deepEqual(submitted.views, { Area: input.area })
  assert.deepEqual(new Set(submitted.items),
    new Set(input.references.map(({ baseline, guidance }) => ({ baseline, guidance }))))
  assert.deepEqual(observed.receipt, input.receipt)
})
