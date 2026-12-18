import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { openedAlert } from "../../../../../support/contracts/navigation.mts"
import { alerts } from "../../../../../support/fixtures/navigation.mts"

export default defineTest(openedAlert, alerts, ({ input, complete }, result) => {
  assert.deepEqual(result.accepted, complete ? input : undefined)
})
