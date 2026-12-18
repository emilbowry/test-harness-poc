import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { rework } from "../../../../support/contracts/summaryweb.mts"
import { verificationJourneys } from "../../../../support/fixtures/summaryweb.mts"

export default defineTest(rework, verificationJourneys, ({ input }, result) => {
  const items = input.report.cycles.flatMap(cycle => cycle.findings)
  const checks = items.flatMap(item => item.history).filter(step => step !== "repair")
  assert.equal(result.verified, items.length)
  assert.equal(result.returned, items.filter(item => item.history.includes("fail")).length)
  assert.equal(result.checks, checks.length)
  assert.equal(result.failedChecks, checks.filter(step => step === "fail").length)
})
