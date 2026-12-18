import { createHash } from "node:crypto"
import type { DeliveryInput, Recipient } from "../contracts/delivery.mts"

const token = (value: string) => createHash("sha256").update(value).digest("hex")
const channels: Recipient["channels"][] = [[], ["email"], ["push"], ["email", "push"]]
function handoff(stage: number) {
  return { project: "fleet-" + stage, workflow: "inspection-" + stage, stage,
    stageName: "Inspection stage " + stage, asset: "Axle " + stage, generation: "pass-" + stage, open: stage + 1 }
}
function worker(subject: string, project: string, roles: number[], channels: Recipient["channels"],
  withdrawAfterDiscovery = false): Recipient {
  return { subject, project, roles, channels, withdrawAfterDiscovery,
    email: subject + "@example.test", device: "installation-" + subject, token: token(subject) }
}
export function* preferences() {
  for (const stage of [0, 1, 10]) {
    const event = handoff(stage)
    const other = stage === 1 ? 10 : 1
    for (const rotated of [false, true]) {
      const members = channels.map((selection, index) =>
        worker("candidate-" + index, event.project, rotated ? [other, stage] : [stage], selection))
      const controls = [
        worker("other-project", "remote", [stage], ["email", "push"]),
        worker("other-stage", event.project, [other], ["email", "push"]),
        worker("departing", event.project, [stage], ["email", "push"], true),
      ]
      const input: DeliveryInput = { ...event,
        recipients: rotated ? [...controls, ...members].reverse() : [...members, ...controls],
        history: { kind: "dispatch" } }
      yield { input }
    }
  }
}
export function* retries() {
  for (const stage of [0, 2]) for (const throttle of ["push", "email"] as const) {
    const event = handoff(stage)
    const recipient = worker("on-call", event.project, [stage], ["email", "push"])
    const input: DeliveryInput = { ...event, recipients: [recipient],
      history: { kind: "retry", throttle, replays: 2 } }
    yield { input, recipient, throttle }
  }
}
export function* invalidDevices() {
  const event = handoff(1)
  const recipient = worker("mobile", event.project, [event.stage], ["push"])
  // A refresh can rotate the token or register the same token under a later sequence.
  for (const replacement of [null, token("reissued"), recipient.token]) {
    for (const reason of ["BadDeviceToken", "Unregistered"] as const) {
      const input: DeliveryInput = { ...event, recipients: [recipient],
        history: { kind: "reject", reason, replacement, nextGeneration: "next-visit" } }
      yield { input, recipient, replacement }
    }
  }
}
