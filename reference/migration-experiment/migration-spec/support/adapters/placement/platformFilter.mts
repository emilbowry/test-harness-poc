import { cpSync, mkdtempSync, rmSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { defineAdapter } from "../../adapter.mts"
import { filter } from "../../contracts/placement.mts"
import { answer, required } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import { observeNative } from "../ios.mts"
import { platform, type Bindings } from "../ios/platform.mts"

function compileMenu(native: Bindings, stage: string) {
  const { worker, path, build, android } = platform(native, stage, "Placement",
    ["surface", "screen", "projection", "create", "filters", "prepare"])
  const fixture = resolve(import.meta.dirname, "../../native/filter")
  if (native.scope === "Android") return android(["menu"], join(fixture, "android"), "ControlsKt")

  // Expose the panel's tap handler to the observer. Compile the selected UI
  // package intact, with its own assets in a private build directory.
  const library = resolve(dirname(path("menu")), "../../..")
  cpSync(library, join(stage, "ui-swift"), { recursive: true })
  cpSync(join(library, "../shared"), join(stage, "shared"), { recursive: true })
  build("/bin/bash", ["ui-swift/prepare-resources.sh"])
  build("/usr/bin/xcrun", ["swift", "build", "--disable-sandbox", "--package-path", "ui-swift",
    "--scratch-path", "build", "-Xswiftc", "-enable-private-imports", "--jobs", "4"])
  const tool = join(stage, "menu")
  const target = (process.arch === "arm64" ? "arm64" : "x86_64") + "-apple-macosx26.0"
  build("/usr/bin/xcrun", ["swiftc", "-parse-as-library", "-swift-version", "6", "-target", target,
    "-I", "build/debug", join(fixture, "Observe.swift"), "build/debug/VisarisUI.o", "-o", tool])
  return { worker, tool, args: [] }
}

export default async function observe(name: string, inputs: unknown[], operations: Operations) {
  const stage = mkdtempSync(join(required("PROJECT_LOCAL_HOME"), "filter-"))
  try {
    const { worker, tool, args } = compileMenu(operations.nativeBindings(), stage)
    const binary = { ...worker, env: { ...worker.env, MIGRATION_FILTER_COMMAND: JSON.stringify([tool, ...args]) } }
    return await defineAdapter(filter, input => answer(filter.output, observeNative(binary, name, input), name))(
      name, inputs, operations)
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}
