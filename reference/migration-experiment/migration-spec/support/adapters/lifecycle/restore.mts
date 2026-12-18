import { spawnSync } from "node:child_process"
import { copyFileSync, existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { join } from "node:path"
import { defineAdapter } from "../../adapter.mts"
import { restore } from "../../contracts/lifecycle.mts"
import { answer, Blocked, BuildError, Failure } from "../../interfaces.mts"
import { temporary } from "../tooling/scratch.mts"

export default defineAdapter(restore, (input, load) => temporary(dir => {
  const { symbol, source } = load().location("resume", "command")
  const quiesced = symbol === "resume --cache-maintenance-quiesced"
  if (!quiesced && symbol !== "resume") throw new BuildError("Expected the maintenance resume operation")
  // The earlier CLI keeps pause state under its checkout. Give both versions
  // the same pause record and keep their writes out of the revision cache.
  const script = join(dir, "scripts/deployment/infra-lifecycle.mjs")
  mkdirSync(join(dir, "scripts/deployment"), { recursive: true })
  copyFileSync(source, script)
  const state = join(dir, quiesced ? "infra-lifecycle" : ".local/infra-lifecycle")
  mkdirSync(state, { recursive: true })
  writeFileSync(join(state, "dev.json"), JSON.stringify({ generation: input.pause, snapshotName: input.snapshot }))
  const result = spawnSync(process.execPath, ["--import", new URL("./offline.mts", import.meta.url).href,
    script, "resume", "dev", ...quiesced ? ["--cache-maintenance-quiesced"] : []], {
    timeout: 5000, cwd: dir, encoding: "utf8",
    env: { PATH: "", HOME: dir, VISARIS_CHECKOUT_HOME: dir, PULUMI_CONFIG_PASSPHRASE: "offline",
      STIMULUS: JSON.stringify(input) },
  })
  if (result.error) throw result.error
  if (result.stderr.includes("Unmodelled")) throw new Blocked(result.stderr)
  if (!existsSync(join(dir, "effects.json"))) throw new Failure("No resume operation observed. " + result.stderr)
  return answer(restore.output, JSON.parse(readFileSync(join(dir, "effects.json"), "utf8")), "Maintenance operations")
}))
