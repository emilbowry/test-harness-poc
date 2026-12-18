import assert from "node:assert/strict"
import { transport } from "../../../../../support/contracts/transport.mts"
import { apiRequests } from "../../../../../support/fixtures/transport.mts"
import { defineTest } from "../../../../../support/specification.mts"

export default defineTest(transport, apiRequests, ({ input, scoped, url }, calls) => {
  const selected = input.authenticated && input.shell === "admin" && scoped
  assert.ok(calls.length >= (input.challenge ? 2 : 1))
  for (const request of calls) {
    assert.equal(request.url, url)
    if (input.authenticated) assert.ok(request.authenticated)
    assert.equal(request.role, selected ? "administrator" : null)
  }
})
