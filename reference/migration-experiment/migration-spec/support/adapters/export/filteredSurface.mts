import { defineAdapter } from "../../adapter.mts"
import { filteredSurface } from "../../contracts/androidExport.mts"
import { answer } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import { observeNative } from "../ios.mts"
import { compile } from "../ios/build.mts"

export function surfaceObserver(operations: Operations) {
  const native = operations.nativeBindings()
  const binary = compile({ ...native, scope: "Shared Swift",
    commands: native.commands.filter(op => op.source.endsWith(".swift")) }, "Placement")
  return (input: unknown) => answer(filteredSurface.output,
    observeNative(binary, filteredSurface.name, input), filteredSurface.name)
}

export default async function observe(name: string, inputs: unknown[], operations: Operations) {
  return defineAdapter(filteredSurface, surfaceObserver(operations))(name, inputs, operations)
}
