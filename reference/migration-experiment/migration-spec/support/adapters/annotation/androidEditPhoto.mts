import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync } from "node:fs"
import { join, resolve } from "node:path"
import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import { editPhoto } from "../../contracts/annotation.mts"
import { answer, BuildError, Failure, required } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import { observeNative } from "../ios.mts"
import { platform, type Bindings } from "../ios/platform.mts"

const support = resolve(import.meta.dirname, "../../native")

const markupResult = z.object({
  source: z.string(),
  result: z.string().nullable(),
})

function compileMarkup(native: Bindings, stage: string) {
  if (native.scope !== "Android") throw new BuildError("Android photo markup requires the Android scope")
  const { android } = platform(native, stage, "Annotation", ["editor", "presentation", "capture"])
  return android(["markup"], join(support, "android/markup"), "ObserveMarkupKt")
}

export default async function observe(name: string, inputs: unknown[], operations: Operations) {
  const stage = mkdtempSync(join(required("PROJECT_LOCAL_HOME"), "markup-"))
  try {
    const { worker, tool, args, env } = compileMarkup(operations.nativeBindings(), stage)
    return await defineAdapter(editPhoto, input => {
      const cwd = mkdtempSync(join(stage, "device-"))
      const run = spawnSync(
        tool,
        [...args, input.operation, String(input.width), String(input.height), String(input.shade), String(input.stroke)],
        { cwd, encoding: "utf8", env: { ...env, HOME: cwd, TMPDIR: cwd }, timeout: 20_000, maxBuffer: 8 * 1024 * 1024 },
      )
      if (run.error) throw run.error
      if (run.status === 10) throw new Failure(run.stderr.trim() || run.stdout.trim() || "Android photo markup failed")
      if (run.status !== 0) throw new Error(run.stderr.trim() || run.stdout.trim() || "Android photo markup stopped")
      const marked = answer(markupResult, JSON.parse(run.stdout.trim()), name)
      const photos = answer(z.array(z.string()), observeNative(worker, name, {
        ...input, rendition: marked.result,
      }), "Draft after markup")
      const photo = photos.find(photo => !input.charged.includes(photo))
      if (!photo) return { photos, source: marked.source }
      const sample = spawnSync(tool, [...args, "sample", String(input.stroke)], {
        cwd, input: photo + "\n", encoding: "utf8", env: { ...env, HOME: cwd, TMPDIR: cwd }, timeout: 20_000,
      })
      if (sample.error) throw sample.error
      if (sample.status !== 0) {
        if (sample.stderr.includes("Unreadable returned photograph")) throw new Failure("Unreadable draft photograph")
        throw new Error(sample.stderr.trim() || "Unable to sample draft photograph")
      }
      const values = answer(z.object({ acrossMark: z.number(), away: z.number() }),
        JSON.parse(sample.stdout), "Attached photograph")
      return { photos, source: marked.source, sampled: { photo, ...values } }
    })(name, inputs, operations)
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}
