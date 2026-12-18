import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { upload } from "../../../../support/contracts/publication.mts"
import { photos } from "../../../../support/fixtures/publication.mts"

export default defineTest(upload, photos, ({ valid }, result) => {
  assert.equal(result.accepted, valid)
  assert.equal(result.published, valid)
})
