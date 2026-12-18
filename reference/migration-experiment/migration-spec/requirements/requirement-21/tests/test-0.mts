import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { deviceSession } from "../../../support/contracts/androidBridges.mts"
import { sessionRetirements } from "../../../support/fixtures/androidBridges.mts"

export default defineTest(deviceSession, sessionRetirements, ({ input }, outcome) => {
  assert.deepEqual(outcome.acceptedPayloads,
    input.reopen ? [input.firstPayload, input.secondPayload] : [input.firstPayload])
})
