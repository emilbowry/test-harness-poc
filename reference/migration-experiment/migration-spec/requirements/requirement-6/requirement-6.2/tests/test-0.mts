import { eligible } from "../../../../support/assertions/handoff.mts"
import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { delivery } from "../../../../support/contracts/delivery.mts"
import { preferences } from "../../../../support/fixtures/delivery.mts"

export default defineTest(delivery, preferences, ({ input }, observed) => {
  const expected = input.recipients
    .filter(person => eligible(person, input))
    .flatMap(person => person.channels.map(channel => ({
      channel, destination: channel === "email" ? person.email : person.token,
    })))
  const contacted = observed.requests.map(({ channel, destination }) => ({ channel, destination }))
  assert.deepEqual(new Set(contacted), new Set(expected))
})
