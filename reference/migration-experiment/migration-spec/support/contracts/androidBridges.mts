import { z } from "zod"

const point3 = z.tuple([z.number(), z.number(), z.number()])

export const deviceSession = {
  name: "Retire Android device capture session",
  input: z.object({
    kind: z.enum(["dictation", "scan", "drag"]),
    firstPayload: z.string(),
    latePayload: z.string(),
    reopen: z.boolean(),
    secondPayload: z.string(),
  }),
  output: z.object({
    acceptedPayloads: z.array(z.string()),
  }),
}

export const speechDictation = {
  name: "Android offline speech dictation",
  input: z.discriminatedUnion("mode", [
    z.object({
      mode: z.literal("dictate"),
      partials: z.array(z.string()),
      finalTranscript: z.string().min(1),
      duplicateFinal: z.boolean(),
    }),
    z.object({
      mode: z.literal("denied"),
      issue: z.enum(["microphoneDenied", "offlineUnavailable", "recogniserUnavailable"]),
    }),
  ]),
  output: z.object({
    requestedOffline: z.boolean(),
    stopRequested: z.boolean(),
    committed: z.array(z.string()),
    failure: z.string().nullable(),
  }),
}

export const textScanner = {
  name: "Android text marking scanner",
  input: z.object({
    kind: z.enum(["unit", "vehicle"]),
    candidates: z.array(z.object({
      id: z.string(),
      label: z.string(),
      aliases: z.array(z.string()),
    })).nonempty(),
    firstSessionFrames: z.array(z.array(z.string())),
    lateFrameAfterDismiss: z.array(z.string()),
    reopenFrames: z.array(z.array(z.string())),
  }),
  output: z.object({
    forwardedMarkings: z.array(z.string()),
    selectedDestination: z.string().nullable(),
    lateMarkings: z.array(z.string()),
  }),
}

export const snagDrag = {
  name: "Android snag diagram drag",
  input: z.object({
    initial: point3,
    canvasWidth: z.number().positive(),
    canvasHeight: z.number().positive(),
    zoomScale: z.number().positive(),
    dragX: z.number(),
    dragY: z.number(),
    action: z.enum(["confirm", "cancel"]),
  }),
  output: z.object({
    preview: point3,
    final: point3,
    committed: z.boolean(),
  }),
}
