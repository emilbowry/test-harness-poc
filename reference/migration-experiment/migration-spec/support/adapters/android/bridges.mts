import { mkdtempSync, rmSync } from "node:fs"
import { join } from "node:path"
import { z } from "zod"
import { matchCapture } from "../scanner.mts"
import { compileBridge, runBridge } from "./kotlin.mts"
import { defineAdapter } from "../../adapter.mts"
import {
  deviceSession,
  snagDrag,
  speechDictation,
  textScanner,
} from "../../contracts/androidBridges.mts"
import { BuildError, answer, required } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"

type DriverSpec = Parameters<typeof compileBridge>[1]

const drivers = new Map<string, DriverSpec>([
  [deviceSession.name, {
    aliases: ["session"],
    driverFile: "ObserveDeviceSession.kt",
    mainClass: "com.visaris.inspect.ObserveDeviceSessionKt",
  }],
  [speechDictation.name, {
    aliases: ["speech"],
    driverFile: "ObserveSpeechDictation.kt",
    mainClass: "com.visaris.inspect.ObserveSpeechDictationKt",
  }],
  [textScanner.name, {
    aliases: ["scanner"],
    driverFile: "ObserveTextScanner.kt",
    mainClass: "com.visaris.inspect.ObserveTextScannerKt",
  }],
  [snagDrag.name, {
    aliases: ["geometry", "drag"],
    driverFile: "ObserveSnagDrag.kt",
    mainClass: "com.visaris.inspect.ObserveSnagDragKt",
  }],
])

export default async function observe(name: string, inputs: unknown[], operations: Operations) {
  const spec = drivers.get(name)
  if (!spec) throw new BuildError("Incompatible Android bridge adapter for " + name)
  const stage = mkdtempSync(join(required("PROJECT_LOCAL_HOME"), "android-bridges-"))
  try {
    const { tool, args } = compileBridge(operations, spec, stage)
    if (name === deviceSession.name) {
      return await defineAdapter(deviceSession, input => {
        const stdin = [
          input.kind,
          input.firstPayload,
          input.latePayload,
          String(input.reopen),
          input.secondPayload,
        ].join("\n") + "\n"
        return answer(deviceSession.output, runBridge(tool, args, stage, stdin), name)
      })(name, inputs, operations)
    }
    if (name === speechDictation.name) {
      return await defineAdapter(speechDictation, input => {
        const lines = input.mode === "dictate"
          ? ["dictate", input.finalTranscript, String(input.duplicateFinal), ...input.partials]
          : ["denied", input.issue]
        return answer(speechDictation.output, runBridge(tool, args, stage, lines.join("\n") + "\n"), name)
      })(name, inputs, operations)
    }
    if (name === textScanner.name) {
      return await defineAdapter(textScanner, input => {
        const sections = [
          input.firstSessionFrames.map(frame => frame.join("\t")),
          [input.lateFrameAfterDismiss.join("\t")],
          input.reopenFrames.map(frame => frame.join("\t")),
        ]
        const stdin = input.kind + "\n" + sections.map(section => section.join("\n")).join("\n---\n") + "\n"
        const frames = z.array(z.string())
        const { before, late, active } = answer(z.object({ before: frames, late: frames, active: frames }),
          runBridge(tool, args, stage, stdin), name)
        const matched = matchCapture({
          candidates: input.candidates.map(item => ({ ...item, name: item.label, nominal: item.id })),
          observations: [...late, ...active],
        }, operations)
        return {
          forwardedMarkings: [...before, ...active], lateMarkings: late,
          selectedDestination: matched.kind === "unique" ? matched.id : null,
        }
      })(name, inputs, operations)
    }
    return await defineAdapter(snagDrag, input => {
      const stdin = [
        String(input.initial[0]),
        String(input.initial[1]),
        String(input.initial[2]),
        String(input.canvasWidth),
        String(input.canvasHeight),
        String(input.zoomScale),
        String(input.dragX),
        String(input.dragY),
        input.action,
      ].join("\n") + "\n"
      return answer(snagDrag.output, runBridge(tool, args, stage, stdin), name)
    })(name, inputs, operations)
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}
