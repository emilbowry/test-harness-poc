import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { photoSources } from "../../../support/contracts/annotation.mts"
import { cameras } from "../../../support/fixtures/annotation.mts"

export default defineTest(photoSources, cameras, (_, offered) => {
  assert.ok(offered.includes("camera"))
  assert.ok(offered.includes("library"))
})
