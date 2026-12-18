import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { publish, type StoredItem } from "../../../../support/contracts/publication.mts"
import { references } from "../../../../support/fixtures/publication.mts"

export default defineTest(publish, references, ({ input }, [reading]) => {
  assert.ok(reading)
  assert.equal(reading.items.length, input.revisions[0]!.length)
  for (const expected of input.revisions[0]!) {
    const item: StoredItem | undefined = reading.items.find(entry => entry.id === expected.id)
    assert.ok(item)
    assert.equal(item.location, "n/a")
    assert.deepEqual(item.baseline, expected.baseline)
    assert.equal(item.guidance, expected.guidance)
    assert.deepEqual(new Set(item.referenceDigests), new Set(expected.referenceDigests))
  }
  assert.deepEqual(new Set(reading.photos), new Set(input.media))
})
