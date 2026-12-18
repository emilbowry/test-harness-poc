import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { z } from "zod"
import { observerEnvironment, offlineObserver } from "./offline.mts"
import { Blocked, BuildError, Failure, decode, diagnostic, outcome, required } from "./interfaces.mts"

function observe(name: string, inputs: readonly unknown[]): unknown[] {
  const dir = mkdtempSync(join(required("PROJECT_LOCAL_HOME"), "observe-"))
  try {
    const output = join(dir, "observations.json")
    // No tests, assertions, expected results or successful-run receipt in the child.
    const [executable, args] = offlineObserver(join(import.meta.dirname, "observe.mts"), output)
    const child = spawnSync(executable, args, {
      input: JSON.stringify({ name, inputs }), env: observerEnvironment(), encoding: "utf8", maxBuffer: 16 * 1024 * 1024,
    })
    if (child.error) throw child.error
    const detail = child.status !== 0 && existsSync(output) ? readFileSync(output, "utf8") : child.stderr || child.stdout || "Observer stopped " + (child.signal ?? child.status)
    if (/sandbox_apply:|^sandbox-exec:/m.test(detail)) throw new Blocked(detail)
    if (child.status === 10) throw new Failure(detail)
    if (child.status === 11) throw new BuildError(detail)
    if (child.status === 13) throw new Blocked(detail)
    if (child.status !== 0) throw new Error(detail)
    return z.array(z.unknown()).parse(JSON.parse(readFileSync(output, "utf8")))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

export async function run(test: URL): Promise<void> {
  const receipt = required("TEST_RESULT")
  try {
    const loaded: unknown = await import(test.href)
    const { default: exercise } = decode(z.object({ default: z.custom<(...args: unknown[]) => unknown>(value => typeof value === "function") }), loaded, "Executable specification")
    let observed = 0
    function runCases(name: string, cases: readonly unknown[]) {
      const observations = observe(name, cases)
      observed += observations.length
      return observations
    }
    const count = decode(z.int().positive(), await exercise(runCases), "Completed cases")
    if (observed !== count) throw new BuildError("Test did not account for the observed cases")
    writeFileSync(receipt, "checked " + count + " cases")
  } catch (error) {
    writeFileSync(receipt, diagnostic(error))
    process.exitCode = outcome(error)
  }
}
