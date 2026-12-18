import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { androidHandoffIntent } from "../../../../support/contracts/androidHandoff.mts"
import { androidHandoffIntents } from "../../../../support/fixtures/androidHandoff.mts"

export default defineTest(androidHandoffIntent, androidHandoffIntents, ({ expected }, result) => {
  assert.deepEqual(result.forwarded, expected === undefined ? [] : [expected])
})
