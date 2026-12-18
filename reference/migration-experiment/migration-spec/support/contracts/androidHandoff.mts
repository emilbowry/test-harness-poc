import { z } from "zod"

const channel = z.enum(["email", "push"])
const pushPlatform = z.enum(["fcm", "apns"])
const deliveryChannel = z.enum(["email", "fcm", "apns"])

const fcmRecipient = z.object({
  subject: z.string(),
  project: z.string(),
  roles: z.array(z.int().nonnegative()),
  withdrawAfterDiscovery: z.boolean(),
  channels: z.array(channel),
  email: z.string(),
  device: z.string(),
  token: z.string(),
  platform: pushPlatform,
})

const fcmPayload = z.object({
  project: z.string().optional(),
  workflow: z.string().optional(),
  stage: z.int().nonnegative().optional(),
  asset: z.string().optional(),
  stageName: z.string().optional(),
  open: z.int().nonnegative().optional(),
  title: z.string().optional(),
  body: z.string().optional(),
})

const fcmDeliveryInput = z.object({
  project: z.string(),
  stage: z.int().nonnegative(),
  asset: z.string(),
  workflow: z.string(),
  generation: z.string(),
  stageName: z.string(),
  open: z.int().positive(),
  recipients: z.array(fcmRecipient).nonempty(),
  history: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("dispatch") }),
    z.object({ kind: z.literal("retry"), throttle: z.enum(["fcm", "email"]), replays: z.int().positive() }),
    z.object({
      kind: z.literal("reject"),
      reason: z.enum(["UNREGISTERED", "INVALID_ARGUMENT"]),
      replacement: z.string().nullable(),
      nextGeneration: z.string(),
    }),
  ]),
})

const fcmDeliveryRequest = z.object({
  round: z.int().nonnegative(),
  channel: deliveryChannel,
  destination: z.string(),
  outcome: z.enum(["accepted", "throttled", "invalid"]),
  payload: fcmPayload.optional(),
})

export const fcmDelivery = {
  name: "Deliver a handoff to Android Workers via FCM",
  input: fcmDeliveryInput,
  output: z.object({
    requests: z.array(fcmDeliveryRequest),
    registrations: z.record(z.string(), z.string().nullable()),
  }),
}

const seededInstallation = z.object({
  installationId: z.string(),
  subject: z.string(),
  platform: pushPlatform,
  token: z.string(),
  sequence: z.int().positive(),
  environment: z.enum(["sandbox", "production"]).optional(),
})

const storedInstallation = z.object({
  installationId: z.string(),
  subject: z.string(),
  platform: z.enum(["fcm", "apns", "unknown"]),
  token: z.string().nullable(),
})

const fcmRegistrationInput = z.object({
  accounts: z.array(z.string()).nonempty(),
  initial: z.array(seededInstallation),
  steps: z.array(seededInstallation).nonempty(),
})

export const fcmRegistration = {
  name: "Register and refresh Android FCM installations",
  input: fcmRegistrationInput,
  output: z.object({
    steps: z.array(z.object({ accepted: z.boolean(), active: z.array(storedInstallation) })),
  }),
}

const intentExtra = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("string"), value: z.string() }),
  z.object({ kind: z.literal("int"), value: z.int() }),
])

const androidHandoffIntentInput = z.object({
  present: z.boolean(),
  extras: z.record(z.string(), intentExtra),
})

const handoffDestination = z.object({
  project: z.string(),
  workflow: z.string(),
  stage: z.int().nonnegative(),
})

export const androidHandoffIntent = {
  name: "Recover a handoff destination from an Android notification intent",
  input: androidHandoffIntentInput,
  output: z.object({
    forwarded: z.array(handoffDestination),
  }),
}

export type FcmRecipient = z.infer<typeof fcmRecipient>
export type FcmPayload = z.infer<typeof fcmPayload>
export type FcmDeliveryInput = z.infer<typeof fcmDeliveryInput>
export type FcmDeliveryRequest = z.infer<typeof fcmDeliveryRequest>
export type SeededInstallation = z.infer<typeof seededInstallation>
export type StoredInstallation = z.infer<typeof storedInstallation>
export type FcmRegistrationInput = z.infer<typeof fcmRegistrationInput>
export type AndroidHandoffIntentInput = z.infer<typeof androidHandoffIntentInput>
export type HandoffDestination = z.infer<typeof handoffDestination>

export const androidTokenDelivery = {
  name: "Submit initial and refreshed FCM tokens from an Android installation",
  input: z.object({
    installationId: z.string(), initialToken: z.string(), refreshedTokens: z.array(z.string()).nonempty(),
  }),
  output: z.object({ submissions: z.array(z.object({
    installationId: z.string(), platform: z.string(), token: z.string(),
  })) }),
}
