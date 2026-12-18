import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { handoff } from "../../../support/contracts/settlement.mts"
import { advances } from "../../../support/fixtures/settlement.mts"

export default defineTest(handoff, advances, ({ input }, notices) => {
  const stage = input.closing + 1
  const message = notices.find(n => n.workflowId === input.workflow && n.projectId === input.project)
  assert.ok(message)
  assert.equal(message.targetRoleIndex, stage)
  assert.equal(message.targetPhase, input.stages[stage])
  assert.equal(message.assetLabel, input.label)
  assert.equal(message.openItemCount, input.decisions.length)
})
