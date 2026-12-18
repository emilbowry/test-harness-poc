import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { attachment } from "../../../../support/contracts/publication.mts"
import { revisions } from "../../../../support/fixtures/publication.mts"

export default defineTest(attachment, revisions, ({ input }, observed) => {
  assert.equal(observed.original.configurationId, observed.pin)
  assert.deepEqual(observed.original.path.map(stage => stage.id), [input.project, input.branch, input.group, input.asset])
  assert.deepEqual(observed.original.views, { Side: input.view })
  assert.equal(observed.sibling, false)
  assert.equal(observed.otherBranch, false)
  assert.equal(observed.otherView, false)
})
