import { eligible } from "../../../support/assertions/handoff.mts"
import assert from "node:assert/strict"
import { defineTest } from "../../../support/specification.mts"
import { fcmDelivery } from "../../../support/contracts/androidHandoff.mts"
import { fcmPreferences } from "../../../support/fixtures/androidHandoff.mts"

export default defineTest(fcmDelivery, fcmPreferences, ({ input }, observed) => {
  const recipients = input.recipients.filter(person => eligible(person, input))
  const expectedFcm = recipients
    .filter(person => person.platform === "fcm" && person.channels.includes("push"))
    .map(person => person.token)
  const expectedApns = recipients
    .filter(person => person.platform === "apns" && person.channels.includes("push"))
    .map(person => person.token)
  const expectedEmail = recipients
    .filter(person => person.channels.includes("email"))
    .map(person => person.email)

  const fcmRequests = observed.requests.filter(request => request.channel === "fcm")
  assert.equal(fcmRequests.length, expectedFcm.length)
  assert.deepEqual(new Set(fcmRequests.map(request => request.destination)), new Set(expectedFcm))

  for (const request of fcmRequests) {
    assert.equal(request.outcome, "accepted")
    assert.ok(request.payload)
    assert.equal(request.payload.project, input.project)
    assert.equal(request.payload.workflow, input.workflow)
    assert.equal(request.payload.stage, input.stage)
    assert.equal(request.payload.open, input.open)
    assert.ok(
      request.payload.asset === input.asset || Boolean(request.payload.body?.includes(input.asset)),
      "FCM notification must include the asset label",
    )
    assert.ok(
      request.payload.stageName === input.stageName || Boolean(request.payload.title?.includes(input.stageName)),
      "FCM notification must include the destination stage name",
    )
  }

  const apnsRequests = observed.requests.filter(request => request.channel === "apns")
  assert.deepEqual(new Set(apnsRequests.map(request => request.destination)), new Set(expectedApns))

  const emailRequests = observed.requests.filter(request => request.channel === "email")
  assert.deepEqual(new Set(emailRequests.map(request => request.destination)), new Set(expectedEmail))
})
