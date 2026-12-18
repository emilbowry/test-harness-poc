// Keep this entry point free of application imports until tsc succeeds.
import { spawnSync } from "node:child_process"
import { realpathSync, writeFileSync } from "node:fs"
import { resolve, relative } from "node:path"
import { pathToFileURL } from "node:url"

const root = resolve(import.meta.dirname, "..")
const buildError = (detail: string): never => {
  if (process.env.TEST_RESULT) writeFileSync(process.env.TEST_RESULT, detail)
  else console.error("BuildError", detail)
  process.exit(11)
}

function checkedTest(input: string | undefined): string {
  if (!input) return buildError("Missing test path")
  const test = realpathSync(resolve(input))
  if (!/^requirements\/.*\/tests\/test-\d+\.mts$/.test(relative(root, test))) {
    return buildError("Expected a requirement test inside this specification")
  }
  const binding: unknown = JSON.parse(process.env.TEST_BINDING ?? "{}")
  if (!binding || typeof binding !== "object" || !("adapter" in binding) || typeof binding.adapter !== "string") {
    return buildError("Missing production adapter declaration")
  }
  const unavailable = "requiresOnline" in binding && binding.requiresOnline === true ? "Requires online infrastructure"
    : "requiresSimulator" in binding && binding.requiresSimulator === true ? "Requires an iOS simulator" : undefined
  if (unavailable) {
    if (process.env.TEST_RESULT) writeFileSync(process.env.TEST_RESULT, unavailable)
    process.exit(13)
  }
  const adapter = realpathSync(resolve(root, binding.adapter))
  if (!/^support\/adapters\/.*\.mts$/.test(relative(root, adapter))) return buildError("Invalid adapter path")
  const check = spawnSync("tsc", ["--project", "tsconfig.json", "--noEmit", "--strict",
    "--noCheck", "false", "--listFiles", "--pretty", "false"],
    { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 })
  const lines = (check.stdout ?? "").split(/\r?\n/)
  if (check.error || check.status !== 0) {
    const diagnostics = lines.filter(s => !s.startsWith("/") || s.includes("error TS"))
    return buildError([check.error?.message, check.stderr, ...diagnostics].filter(Boolean).join("\n")
      || "TypeScript check failed")
  }
  if (!lines.includes(test)) return buildError("tsc did not include " + test)
  if (!lines.includes(adapter)) return buildError("tsc did not include " + adapter)
  process.env.TEST_ADAPTER = adapter
  return test
}

let file: string
try {
  file = checkedTest(process.argv[2])
} catch (error) {
  file = buildError(String(error))
}

const { run } = await import("./suite.mts")
await run(pathToFileURL(file))
