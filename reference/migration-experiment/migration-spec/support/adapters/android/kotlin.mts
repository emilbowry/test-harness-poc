import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { Blocked, BuildError, Failure } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"

const harnessDir = resolve(import.meta.dirname, "../../native/android/bridges")

interface DriverSpec {
  readonly aliases: readonly string[]
  readonly driverFile: string
  readonly fixtures?: readonly string[]
  readonly mainClass: string
}

export function compileBridge(operations: Operations, spec: DriverSpec, stage: string) {
  const native = operations.nativeBindings()
  if (native.scope !== "Android") throw new BuildError("Expected Android scope for Android bridge adapter")
  const sources = new Map<string, string>()
  for (const { alias, source, symbol } of native.commands) {
    if (!/^[A-Za-z_][A-Za-z_0-9]*$/.test(symbol)) throw new BuildError("Invalid platform binding " + symbol)
    if (!new RegExp("\\b" + symbol + "\\b").test(readFileSync(source, "utf8"))) {
      throw new Failure("Missing platform operation " + symbol)
    }
    sources.set(alias, source)
  }
  const files = spec.aliases.map(alias => {
    const file = sources.get(alias)
    if (!file) throw new BuildError("Missing platform binding " + alias)
    return file
  })
  const home = process.env.MIGRATION_KOTLIN_HOME
  if (!home) throw new Blocked("The migration Kotlin toolchain is unavailable")
  const coroutine = join(home, "lib/kotlinx-coroutines-core-jvm.jar")
  if (!existsSync(coroutine)) throw new Blocked("Kotlin coroutines are unavailable")
  const jar = join(stage, "bridges.jar")
  const jvm = ["-J-Duser.home=" + stage, "-J-Djava.io.tmpdir=" + stage]
  const compile = spawnSync(
    join(home, "bin/kotlinc"),
    [
      ...jvm,
      "-classpath",
      coroutine,
      ...new Set(files),
      join(harnessDir, "ObserveBridges.kt"),
      join(harnessDir, spec.driverFile),
      ...(spec.fixtures ?? []).map(file => join(harnessDir, file)),
      "-d",
      jar,
    ],
    { cwd: stage, env: process.env, encoding: "utf8", timeout: 120_000, maxBuffer: 8 * 1024 * 1024 },
  )
  if (compile.error && "code" in compile.error && compile.error.code === "ENOENT") {
    throw new Blocked("Unavailable compiler kotlinc")
  }
  if (compile.error || compile.status !== 0) {
    throw new BuildError(compile.error?.message || compile.stderr.trim() || compile.stdout.trim())
  }
  const runner = existsSync(join(home, "bin/kotlinr")) ? "kotlinr" : "kotlin"
  return {
    tool: join(home, "bin", runner),
    args: [...jvm, "-classpath", jar + ":" + coroutine, spec.mainClass],
  }
}

export function runBridge(tool: string, args: readonly string[], stage: string, stdin: string): unknown {
  const cwd = mkdtempSync(join(stage, "case-"))
  const result = spawnSync(tool, [...args], {
    cwd,
    input: stdin,
    encoding: "utf8",
    env: { ...process.env, HOME: cwd, TMPDIR: cwd },
    timeout: 20_000,
    maxBuffer: 4 * 1024 * 1024,
  })
  if (result.error) throw result.error
  if (result.status !== 0) {
    const message = result.stderr.trim() || result.stdout.trim() || "Android bridge harness failed"
    if (/kotlin\.NotImplementedError|UnsupportedOperationException: (?:Not implemented|TODO)/.test(message)) {
      throw new Failure(message)
    }
    throw new Error(message)
  }
  return JSON.parse(result.stdout.trim())
}

