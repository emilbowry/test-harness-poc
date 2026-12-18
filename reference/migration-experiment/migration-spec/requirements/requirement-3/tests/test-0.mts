import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { publish } from "../../../support/contracts/publication.mts"
import { revisions } from "../../../support/fixtures/publication.mts"

export default defineTest(publish, revisions, ({ input }, readings) => {
  assert.equal(readings.length, input.revisions.length)
  assert.equal(new Set(readings.map(read => read.published)).size, input.revisions.length)
  for (const [index, read] of readings.entries()) {
    assert.equal(read.retrieved, read.published)
    assert.equal(read.scope.configurationId, read.configurationId)
    assert.equal(read.scope.path.at(-1)?.id, input.asset)
    assert.equal(read.scope.views.Side, input.view)
    const items = read.items.map(({ location: _location, ...item }) => item)
    assert.deepEqual(new Set(items), new Set(input.revisions[index]))
  }
})
