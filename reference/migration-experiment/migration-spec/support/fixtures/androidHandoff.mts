import { createHash } from "node:crypto"
import type {
  AndroidHandoffIntentInput,
  FcmDeliveryInput,
  FcmRecipient,
  FcmRegistrationInput,
  HandoffDestination,
  SeededInstallation,
} from "../contracts/androidHandoff.mts"

const apnsToken = (value: string) => createHash("sha256").update("apns:" + value).digest("hex")
const fcmToken = (value: string) => {
  const digest = createHash("sha256").update("fcm:" + value).digest("base64url")
  return "dK9x_" + value.replace(/[^a-zA-Z0-9-]/g, "-") + ":APA91b" + digest
}

const channels: FcmRecipient["channels"][] = [[], ["email"], ["push"], ["email", "push"]]

function handoff(stage: number) {
  return {
    project: "fleet-android-" + stage,
    workflow: "inspection-android-" + stage,
    stage,
    stageName: "Inspection stage " + stage,
    asset: "Bogie " + stage,
    generation: "pass-" + stage,
    open: stage + 1,
  }
}

function worker(
  subject: string,
  project: string,
  roles: number[],
  selection: FcmRecipient["channels"],
  platform: FcmRecipient["platform"] = "fcm",
  withdrawAfterDiscovery = false,
): FcmRecipient {
  return {
    subject,
    project,
    roles,
    channels: selection,
    withdrawAfterDiscovery,
    email: subject + "@example.test",
    device: "installation-" + subject,
    token: platform === "fcm" ? fcmToken(subject) : apnsToken(subject),
    platform,
  }
}

export function* fcmPreferences() {
  for (const stage of [0, 1, 10]) {
    const event = handoff(stage)
    const other = stage === 1 ? 10 : 1
    for (const rotated of [false, true]) {
      const androidMembers = channels.map((selection, index) =>
        worker("android-" + index, event.project, rotated ? [other, stage] : [stage], selection, "fcm"),
      )
      const appleMember = worker("ios-peer", event.project, [stage], ["push"], "apns")
      const controls = [
        worker("other-project", "remote-fleet", [stage], ["email", "push"], "fcm"),
        worker("other-stage", event.project, [other], ["email", "push"], "fcm"),
        worker("departing", event.project, [stage], ["email", "push"], "fcm", true),
      ]
      const ordered = rotated
        ? [...controls, appleMember, ...androidMembers].reverse()
        : [...androidMembers, appleMember, ...controls]
      const [first, ...rest] = ordered
      const input: FcmDeliveryInput = {
        ...event,
        recipients: [first!, ...rest],
        history: { kind: "dispatch" },
      }
      yield { input }
    }
  }
}

export function* fcmRegistrations() {
  const androidA = "11111111-1111-4111-8111-111111111111"
  const androidB = "22222222-2222-4222-8222-222222222222"
  const appleA = "33333333-3333-4333-8333-333333333333"
  const appleB = "44444444-4444-4444-8444-444444444444"
  const peerAndroid = "55555555-5555-4555-8555-555555555555"

  const case1Initial: SeededInstallation[] = [
    { installationId: appleA, subject: "worker-alpha", platform: "apns", token: apnsToken("alpha-ios"), sequence: 1, environment: "sandbox" },
    { installationId: peerAndroid, subject: "worker-beta", platform: "fcm", token: fcmToken("beta-android-1"), sequence: 1 },
  ]
  const case1Steps: [SeededInstallation, ...SeededInstallation[]] = [
    { installationId: androidA, subject: "worker-alpha", platform: "fcm", token: fcmToken("alpha-android-1"), sequence: 1 },
    { installationId: androidA, subject: "worker-alpha", platform: "fcm", token: fcmToken("alpha-android-2"), sequence: 2 },
    { installationId: androidA, subject: "worker-alpha", platform: "fcm", token: fcmToken("alpha-android-3"), sequence: 3 },
  ]
  const case1: FcmRegistrationInput = {
    accounts: ["worker-alpha", "worker-beta"],
    initial: case1Initial,
    steps: case1Steps,
  }
  yield { input: case1 }

  const case2Initial: SeededInstallation[] = [
    { installationId: appleA, subject: "worker-gamma", platform: "apns", token: apnsToken("gamma-ios-1"), sequence: 1, environment: "sandbox" },
    { installationId: androidB, subject: "worker-gamma", platform: "fcm", token: fcmToken("gamma-tablet-1"), sequence: 1 },
  ]
  const case2Steps: [SeededInstallation, ...SeededInstallation[]] = [
    { installationId: androidA, subject: "worker-gamma", platform: "fcm", token: fcmToken("gamma-phone-1"), sequence: 1 },
    { installationId: androidA, subject: "worker-gamma", platform: "fcm", token: fcmToken("gamma-phone-2"), sequence: 2 },
    { installationId: appleB, subject: "worker-gamma", platform: "apns", token: apnsToken("gamma-ios-2"), sequence: 1, environment: "sandbox" },
  ]
  const case2: FcmRegistrationInput = {
    accounts: ["worker-gamma"],
    initial: case2Initial,
    steps: case2Steps,
  }
  yield { input: case2 }
}

export function* invalidFcmDevices() {
  const event = handoff(1)
  const recipient = worker("android-mobile", event.project, [event.stage], ["push"], "fcm")
  // A concurrent refresh can rotate the token or register the same token under a newer sequence.
  for (const replacement of [null, fcmToken("reissued"), recipient.token]) {
    for (const reason of ["UNREGISTERED", "INVALID_ARGUMENT"] as const) {
      const input: FcmDeliveryInput = {
        ...event,
        recipients: [recipient],
        history: { kind: "reject", reason, replacement, nextGeneration: "next-visit" },
      }
      yield { input, recipient, replacement }
    }
  }
}

export function* fcmRetries() {
  for (const stage of [0, 2]) {
    for (const throttle of ["fcm", "email"] as const) {
      const event = handoff(stage)
      const recipient = worker("on-call-android", event.project, [stage], ["email", "push"], "fcm")
      const input: FcmDeliveryInput = {
        ...event,
        recipients: [recipient],
        history: { kind: "retry", throttle, replays: 2 },
      }
      yield { input, recipient, throttle }
    }
  }
}

export function* androidHandoffIntents(): Generator<{
  input: AndroidHandoffIntentInput
  expected?: HandoffDestination
}> {
  const validTargets: HandoffDestination[] = [
    { project: "depot-east", workflow: "wf-east-0", stage: 0 },
    { project: "depot-west", workflow: "wf-west-2", stage: 2 },
    { project: "depot-north", workflow: "wf-north-10", stage: 10 },
  ]

  for (const target of validTargets) {
    yield {
      input: {
        present: true,
        extras: {
          projectId: { kind: "string", value: target.project },
          workflowId: { kind: "string", value: target.workflow },
          targetRole: { kind: "string", value: String(target.stage) },
        },
      },
      expected: target,
    }
  }

  const base = validTargets[1]!
  const invalidCases: AndroidHandoffIntentInput[] = [
    // Null intent
    { present: false, extras: {} },
    // Missing projectId
    {
      present: true,
      extras: {
        workflowId: { kind: "string", value: base.workflow },
        targetRole: { kind: "string", value: String(base.stage) },
      },
    },
    // Missing workflowId
    {
      present: true,
      extras: {
        projectId: { kind: "string", value: base.project },
        targetRole: { kind: "string", value: String(base.stage) },
      },
    },
    // Missing targetRole
    {
      present: true,
      extras: {
        projectId: { kind: "string", value: base.project },
        workflowId: { kind: "string", value: base.workflow },
      },
    },
    // Empty projectId
    {
      present: true,
      extras: {
        projectId: { kind: "string", value: "" },
        workflowId: { kind: "string", value: base.workflow },
        targetRole: { kind: "string", value: String(base.stage) },
      },
    },
    // Blank whitespace projectId
    {
      present: true,
      extras: {
        projectId: { kind: "string", value: "   \t\n " },
        workflowId: { kind: "string", value: base.workflow },
        targetRole: { kind: "string", value: String(base.stage) },
      },
    },
    // Blank whitespace workflowId
    {
      present: true,
      extras: {
        projectId: { kind: "string", value: base.project },
        workflowId: { kind: "string", value: "   " },
        targetRole: { kind: "string", value: String(base.stage) },
      },
    },
    // Blank targetRole
    {
      present: true,
      extras: {
        projectId: { kind: "string", value: base.project },
        workflowId: { kind: "string", value: base.workflow },
        targetRole: { kind: "string", value: "  " },
      },
    },
    // Non-numeric targetRole
    {
      present: true,
      extras: {
        projectId: { kind: "string", value: base.project },
        workflowId: { kind: "string", value: base.workflow },
        targetRole: { kind: "string", value: "stage-two" },
      },
    },
    // Fractional targetRole
    {
      present: true,
      extras: {
        projectId: { kind: "string", value: base.project },
        workflowId: { kind: "string", value: base.workflow },
        targetRole: { kind: "string", value: "1.5" },
      },
    },
    // Negative targetRole
    {
      present: true,
      extras: {
        projectId: { kind: "string", value: base.project },
        workflowId: { kind: "string", value: base.workflow },
        targetRole: { kind: "string", value: "-1" },
      },
    },
    // Integer overflow targetRole
    {
      present: true,
      extras: {
        projectId: { kind: "string", value: base.project },
        workflowId: { kind: "string", value: base.workflow },
        targetRole: { kind: "string", value: "99999999999999999999" },
      },
    },
  ]

  for (const input of invalidCases) {
    yield { input }
  }
}

export function* androidTokenChanges() {
  for (const { input } of fcmRegistrations()) {
    const { installationId, token: initialToken } = input.steps[0]!
    const refreshedTokens = input.steps.slice(1).filter(step => step.installationId === installationId)
      .map(step => step.token)
    yield { input: { installationId, initialToken, refreshedTokens } }
  }
}
