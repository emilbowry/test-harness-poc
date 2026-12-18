import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { androidTokenDelivery } from "../../../../support/contracts/androidHandoff.mts"
import { androidTokenChanges } from "../../../../support/fixtures/androidHandoff.mts"

export default defineTest(androidTokenDelivery, androidTokenChanges, ({ input }, observed) => {
  const expected = [input.initialToken, ...input.refreshedTokens].map(token => ({
    installationId: input.installationId, platform: "fcm", token,
  }))
  assert.deepEqual(observed.submissions, expected)
})
