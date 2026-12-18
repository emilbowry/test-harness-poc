import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { offered } from "../../../support/contracts/localdata.mts"
import { renamedDispatch } from "../../../support/fixtures/localdata.mts"

export default defineTest(offered, renamedDispatch, ({ input }, options) => {
  assert.deepEqual(options, input.assets)
})
