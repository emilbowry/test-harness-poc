import type { z } from "zod"
import { recaptures } from "./navigation.mts"
import type {
  deviceSession,
  snagDrag,
  speechDictation,
  textScanner,
} from "../contracts/androidBridges.mts"

export function* sessionRetirements() {
  for (const kind of ["dictation", "scan", "drag"] as const) {
    for (const reopen of [false, true]) {
      const input: z.infer<typeof deviceSession.input> = {
        kind,
        firstPayload: kind + "-active-1",
        latePayload: kind + "-stale-late",
        reopen,
        secondPayload: kind + "-active-2",
      }
      yield { input }
    }
  }
}

export function* dictationFlows() {
  const dictateCases: z.infer<typeof speechDictation.input>[] = [
    {
      mode: "dictate",
      partials: ["near", "near top hinge"],
      finalTranscript: "near top left hinge",
      duplicateFinal: false,
    },
    {
      mode: "dictate",
      partials: ["below valve"],
      finalTranscript: "below relief valve",
      duplicateFinal: true,
    },
    {
      mode: "dictate",
      partials: ["corrosion"],
      finalTranscript: "surface corrosion observed",
      duplicateFinal: true,
    },
  ]
  for (const input of dictateCases) yield { input }

  for (const issue of ["microphoneDenied", "offlineUnavailable", "recogniserUnavailable"] as const) {
    const input: z.infer<typeof speechDictation.input> = {
      mode: "denied",
      issue,
    }
    yield { input }
  }
}

export function* scannerCaptures() {
  const candidates = [
    { id: "unit-4501", label: "4501", aliases: ["395-001", "U4501"] },
    { id: "unit-4502", label: "4502", aliases: ["395-002", "U4502"] },
  ]
  const cases: Array<{
    input: z.infer<typeof textScanner.input>
    expectedDestination: string | null
    expectedMarkings: string[]
  }> = [
    {
      input: {
        kind: "unit", candidates,
        firstSessionFrames: [["blur", "395-001"]],
        lateFrameAfterDismiss: ["395-002"],
        reopenFrames: [],
      },
      expectedDestination: null,
      expectedMarkings: ["blur", "395-001"],
    },
    {
      input: {
        kind: "unit", candidates,
        firstSessionFrames: [["noise"]],
        lateFrameAfterDismiss: ["395-001"],
        reopenFrames: [["U4502"]],
      },
      expectedDestination: "unit-4502",
      expectedMarkings: ["noise", "U4502"],
    },
  ]
  yield* cases
  for (const { input, target } of recaptures()) {
    yield {
      input: {
        kind: "vehicle" as const,
        candidates: input.vehicles.map(({ id, marking }) => ({ id, label: marking, aliases: [] as string[] })),
        firstSessionFrames: [["blur"]], lateFrameAfterDismiss: [input.previous],
        reopenFrames: [[input.observed]],
      },
      expectedDestination: target, expectedMarkings: ["blur", input.observed],
    }
  }
}

export function* diagramDrags() {
  const cases: { input: z.infer<typeof snagDrag.input>; target: [number, number] }[] = [
    { input: {
      initial: [0.25, 0.4, 0.375], canvasWidth: 400, canvasHeight: 200, zoomScale: 1,
      dragX: 300, dragY: 50, action: "confirm",
    }, target: [0.75, 0.25] },
    // A pin at the quarter marks is drawn at (60, 200) on this zoomed diagram.
    { input: {
      initial: [0.5, 0.4, 0.625], canvasWidth: 360, canvasHeight: 240, zoomScale: 2,
      dragX: 60, dragY: 200, action: "confirm",
    }, target: [0.25, 0.75] },
    { input: {
      initial: [0.5, 0.5, 0.125], canvasWidth: 400, canvasHeight: 200, zoomScale: 1,
      dragX: -40, dragY: 260, action: "confirm",
    }, target: [0, 1] },
    { input: {
      initial: [0.2, 0.7, 0.875], canvasWidth: 390, canvasHeight: 195, zoomScale: 1.5,
      dragX: 330, dragY: 30, action: "cancel",
    }, target: [0.8, 0.2] },
  ]
  yield* cases
}
