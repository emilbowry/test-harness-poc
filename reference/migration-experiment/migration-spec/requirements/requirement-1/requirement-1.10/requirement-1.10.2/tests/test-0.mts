import assert from "node:assert/strict"
import { defineTest } from "../../../../../support/specification.mts"
import { requests } from "../../../../../support/contracts/session.mts"
import { transports } from "../../../../../support/fixtures/session.mts"
import { worker } from "../../../../../support/fixtures/memberships.mts"

export default defineTest(requests, transports, ({ input }, headers) => {
  assert.ok(headers.project.length >= input.operations.length)
  for (const stage of headers.project) assert.equal(stage, worker(input.selected))
  assert.ok(headers.discovery.length > 0)
  for (const stage of headers.discovery) assert.equal(stage, null)
})
