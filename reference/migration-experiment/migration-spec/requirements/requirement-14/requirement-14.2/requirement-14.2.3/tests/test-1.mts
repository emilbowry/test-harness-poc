import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { grantDurations } from "../../../../../support/contracts/session.mts"
import { grantAccounts } from "../../../../../support/fixtures/session.mts"

export default defineTest(grantDurations, grantAccounts, (_, observations) => {
  const { defaultTimeout, normalTimeout, restore, signIn, firstPassword } = observations
  for (const attempt of [restore, signIn, firstPassword]) {
    assert.ok(attempt.requested)
    assert.ok(attempt.opened)
  }
  const restoration = restore.timeout ?? defaultTimeout
  assert.ok(restoration > 0 && restoration < normalTimeout, "Only restoration gets a shorter wait")
  for (const fresh of [signIn, firstPassword]) {
    assert.ok((fresh.timeout ?? defaultTimeout) >= normalTimeout, "Fresh grant acquisition must allow the normal request duration")
  }
})
