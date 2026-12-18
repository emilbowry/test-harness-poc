import { readFileSync, writeFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { z } from "zod"
import { Blocked, decode, diagnostic, outcome, required } from "./interfaces.mts"
import { production } from "./production.mts"

async function main() {
  globalThis.fetch = async () => { throw new Blocked("Live HTTP is disabled in conformance runs") }
  const { name, inputs } = decode(z.object({ name: z.string(), inputs: z.array(z.unknown()).nonempty() }),
    JSON.parse(readFileSync(0, "utf8")), "Observation request")
  const binding = production()
  const loaded: unknown = await import(pathToFileURL(required("TEST_ADAPTER")).href)
  const { default: apply } = decode(z.object({ default: z.custom<(...args: unknown[]) => unknown>(value => typeof value === "function") }), loaded, "Production adapter")
  const results: unknown = await apply(name, inputs, binding.operations)
  binding.verify()
  const dest = decode(z.string(), process.argv[2], "Observation path")
  writeFileSync(dest, JSON.stringify(results))
}

try {
  await main()
} catch (error) {
  if (process.argv[2]) writeFileSync(process.argv[2], diagnostic(error))
  process.exitCode = outcome(error)
}
