import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { photographs } from "../../../../support/contracts/archiveweb.mts"
import { galleries } from "../../../../support/fixtures/archiveweb.mts"

export default defineTest(photographs, galleries, ({ input }, gallery) => {
  const evidence = input.report.cycles[input.selected]!.findings[0]!.photos
  assert.equal(gallery.opened, evidence[input.start])
  assert.equal(gallery.seen.length, input.keys.length)
  let previous = gallery.opened
  for (const seen of gallery.seen) {
    assert.ok(evidence.includes(seen))
    assert.notEqual(seen, previous)
    previous = seen
  }
  assert.ok(gallery.dismissed)
})
