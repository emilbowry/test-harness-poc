import { z } from "zod"

const workspace = z.object({
  issuer: z.string(), subject: z.string(), project: z.string(), role: z.int().nonnegative(),
  workflow: z.string(), node: z.string(), savedAt: z.string(),
})
const evidence = workspace.extend({
  capacity: z.int().nonnegative(), charged: z.array(z.string()), note: z.string(),
})
export const photoSources = {
  name: "Offer a new evidence source",
  input: evidence.extend({ camera: z.boolean() }),
  output: z.array(z.enum(["camera", "library"])),
}
export const editPhoto = {
  name: "Annotate an incoming photograph",
  input: evidence.extend({
    operation: z.enum(["confirm", "cancel"]),
    shade: z.int().min(0).max(255), width: z.int().positive(), height: z.int().positive(),
    stroke: z.number().positive().lt(1),
  }),
  output: z.object({
    photos: z.array(z.string()), source: z.string(),
    sampled: z.object({ photo: z.string(), acrossMark: z.number(), away: z.number() }).optional(),
  }),
}
export const reopenEvidence = {
  name: "Continue adding evidence to a saved draft",
  input: evidence.extend({ incoming: z.array(z.string()) }),
  output: z.object({ reopened: z.array(z.string()), additions: z.array(z.array(z.string())) }),
}

const fields = z.object({
  quantity: z.int().positive(), severity: z.enum(["low", "medium", "high"]),
  selections: z.array(z.string()), photos: z.array(z.string()),
})
const note = workspace.extend({ typed: z.string(), fields })
const recording = note.extend({ partials: z.array(z.string()), final: z.string().min(1) })
export const dictate = {
  name: "Dictate into an existing note", input: recording,
  output: z.object({ text: z.string(), fields }),
}
export const stopRecording = {
  name: "Stop dictating and save",
  input: recording.extend({ acquisition: z.string(), prefix: z.string() }),
  output: z.object({ stopReceived: z.boolean(), saved: z.string().optional() }),
}
export const deniedSpeech = {
  name: "Explain why dictation cannot start",
  input: note.extend({ issue: z.enum(["speech", "microphone", "unavailable", "offline"]) }),
  output: z.object({ text: z.string(), reason: z.string().optional(), explanation: z.string().optional() }),
}
export const leaveRecording = {
  name: "Leave a recording and begin another note",
  input: note.extend({ interim: z.string(), next: z.string(), late: z.string() }),
  output: z.object({ stopped: z.boolean(), text: z.string() }),
}
