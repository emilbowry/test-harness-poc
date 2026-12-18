import assert from "node:assert/strict"
import type { DeliveryRequest } from "../contracts/delivery.mts"
import type { FcmDeliveryRequest } from "../contracts/androidHandoff.mts"

type Attempt = DeliveryRequest | FcmDeliveryRequest
type Push = "fcm" | "push"
type Recipient = { token: string; email: string; device: string }

export function eligible(person: { project: string; roles: number[]; withdrawAfterDiscovery: boolean },
  handoff: { project: string; stage: number }) {
  return person.project === handoff.project && person.roles.includes(handoff.stage) && !person.withdrawAfterDiscovery
}

export function retryDelivery(push: Push, throttle: Push | "email", recipient: Recipient, requests: Attempt[]) {
  const completed = throttle === "email" ? push : "email"
  const attempt = (channel: Push | "email", outcome: Attempt["outcome"]) => ({
    channel, outcome, destination: channel === "email" ? recipient.email : recipient.token,
  })
  const deliveries = (retry: boolean) => requests.filter(request => (request.round > 0) === retry)
    .map(({ channel, outcome, destination }) => ({ channel, outcome, destination }))
  const initial = deliveries(false)
  assert.equal(initial.length, 2)
  assert.deepEqual(new Set(initial), new Set([attempt(throttle, "throttled"), attempt(completed, "accepted")]))
  // The provider accepts every subsequent attempt. This is the entire permitted replay.
  assert.deepEqual(deliveries(true), [attempt(throttle, "accepted")])
}

export function retireRegistration(push: Push, recipient: Recipient, replacement: string | null,
  observed: { requests: Attempt[]; registrations: Record<string, string | null> }) {
  assert.ok(observed.requests.some(request => request.round === 0 && request.channel === push
    && request.destination === recipient.token && request.outcome === "invalid"))
  assert.equal(observed.registrations[recipient.device], replacement)
  const subsequent = observed.requests.filter(request => request.round > 0 && request.channel === push)
  assert.deepEqual(subsequent.map(request => request.destination), replacement === null ? [] : [replacement])
}
