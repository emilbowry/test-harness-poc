import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { Blocked, BuildError, Failure } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import { compile, type Domain } from "./build.mts"

export type Bindings = ReturnType<Operations["nativeBindings"]>

// Each platform has a native control connected to the same Worker. Build the
// Worker and the configured control separately from a single Git revision.
export function platform(native: Bindings, stage: string, domain: Domain, shared: string[]) {
  if (native.scope !== "iOS" && native.scope !== "Android") throw new BuildError("Unknown mobile platform")
  const commands = native.commands.filter(op => shared.includes(op.alias))
  const worker = compile({ ...native, scope: native.legacy ? native.scope : "Shared Swift", commands }, domain)
  const sources = new Map<string, string>()
  for (const { alias, source, symbol } of native.commands) {
    if (shared.includes(alias)) continue
    if (!/^[A-Za-z_][A-Za-z_0-9]*$/.test(symbol)) throw new BuildError("Invalid platform binding " + symbol)
    if (!new RegExp("\\b" + symbol + "\\b").test(readFileSync(source, "utf8"))) {
      throw new Failure("Missing platform operation " + symbol)
    }
    sources.set(alias, source)
  }
  function path(alias: string) {
    const file = sources.get(alias)
    if (!file) throw new BuildError("Missing platform binding " + alias)
    return file
  }
  function build(tool: string, args: string[], env: NodeJS.ProcessEnv = worker.env) {
    const result = spawnSync(tool, args, { cwd: stage, env, encoding: "utf8", timeout: 120_000, maxBuffer: 8 * 1024 * 1024 })
    if (result.error && "code" in result.error && result.error.code === "ENOENT") {
      throw new Blocked("Unavailable compiler " + tool)
    }
    if (result.error || result.status !== 0) {
      throw new BuildError(result.error?.message || result.stderr.trim() || result.stdout.trim())
    }
  }
  function android(aliases: string[], fixture: string, main: string) {
    const home = process.env.MIGRATION_KOTLIN_HOME
    if (!home) throw new Blocked("The migration Kotlin toolchain is unavailable")
    const coroutine = join(home, "lib/kotlinx-coroutines-core-jvm.jar")
    if (!existsSync(coroutine)) throw new Blocked("Kotlin coroutines are unavailable")
    const jar = join(stage, "observer.jar")
    const jvm = ["-J-Duser.home=" + stage, "-J-Djava.io.tmpdir=" + stage]
    const src = new Set(aliases.map(path))
    build(join(home, "bin/kotlinc"), [...jvm, "-classpath", coroutine, ...src, fixture, "-d", jar], process.env)
    const runner = existsSync(join(home, "bin/kotlinr")) ? "kotlinr" : "kotlin"
    return { worker, tool: join(home, "bin", runner), env: process.env,
      args: [...jvm, "-classpath", jar + ":" + coroutine, "com.visaris.inspect." + main] }
  }
  return { worker, path, build, android }
}
