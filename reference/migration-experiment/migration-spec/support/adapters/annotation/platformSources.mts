import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync } from "node:fs"
import { join, resolve } from "node:path"
import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import { photoSources } from "../../contracts/annotation.mts"
import { answer, required } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import { observeNative } from "../ios.mts"
import { platform, type Bindings } from "../ios/platform.mts"

const support = resolve(import.meta.dirname, "../../native")

// Compile the configured presenters unchanged. Each recorder stands in for
// the OS at the point where it receives a request to show a picker.
export function compileCapture(native: Bindings, stage: string) {
  const { worker, path, build, android } = platform(native, stage, "Annotation", ["editor", "presentation", "capture"])
  if (native.scope === "Android") return android(["request", "bind", "presenter"], join(support, "android", "capture"), "ObserveKt")
  const fixture = join(support, "photo")
  const options = ["swiftc", "-parse-as-library", "-swift-version", "6", "-I", stage]
  const objects: string[] = []
  function module(name: string, src: string) {
    const object = join(stage, name + ".o")
    build("/usr/bin/xcrun", [...options, "-module-name", name, "-emit-module", "-emit-object",
      "-emit-module-path", join(stage, name + ".swiftmodule"), src, "-o", object], worker.env)
    objects.push(object)
  }
  module("UIKit", join(fixture, "UIKit.swift"))
  module("PhotosUI", join(fixture, "PhotosUI.swift"))
  module("VisarisInspectWorker", path("interface"))
  const tool = join(stage, "capture")
  build("/usr/bin/xcrun", [...options, ...objects, path("captureType"), path("live"), path("presenter"),
    path("coordinators"), join(fixture, "Observe.swift"), "-o", tool], worker.env)
  return { worker, tool, args: [], env: worker.env }
}

export default async function observe(name: string, inputs: unknown[], operations: Operations) {
  const stage = mkdtempSync(join(required("PROJECT_LOCAL_HOME"), "capture-"))
  try {
    const { worker, tool, args, env } = compileCapture(operations.nativeBindings(), stage)
    return await defineAdapter(photoSources, input => {
      const requested = answer(z.boolean(), observeNative(worker, name, input), name)
      if (!requested) return []
      const cwd = mkdtempSync(join(stage, "device-"))
      const result = spawnSync(tool, [...args, String(input.camera)], {
        cwd, encoding: "utf8", env: { ...env, HOME: cwd, TMPDIR: cwd }, timeout: 20_000,
      })
      if (result.error) throw result.error
      if (result.status !== 0) throw new Error(result.stderr.trim() || "Capture presenter stopped")
      const events = result.stdout.trim().split(/\r?\n/).filter(Boolean)
      return answer(photoSources.output, events.map(event => {
        if (event === "android.media.action.IMAGE_CAPTURE") return "camera"
        if (event === "android.provider.action.PICK_IMAGES") return "library"
        return event
      }), name)
    })(name, inputs, operations)
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}
