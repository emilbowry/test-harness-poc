import { spawnSync } from "node:child_process"
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs"
import { basename, dirname, join } from "node:path"
import { defineAdapter } from "../../adapter.mts"
import { planning } from "../../contracts/tooling.mts"
import { BuildError, required } from "../../interfaces.mts"
import { git, temporary } from "./scratch.mts"

export default defineAdapter(planning, (input, load) => temporary(dir => {
  const ops = load()
  const planner = ops.location("planner", "command")
  if (planner.symbol !== "plan") throw new BuildError("Only release planning is supported")
  const revision = required("TEST_REVISION")
  const repo = required("TEST_REPO")
  // A private index with the exact commit. Only the planner and its environment
  // catalogue are copied. Product commands and probes can only record an invocation.
  git(dir, "init", "-q")
  const objects = git(repo, "rev-parse", "--path-format=absolute", "--git-path", "objects")
  writeFileSync(join(dir, ".git/objects/info/alternates"), objects + "\n")
  git(dir, "update-ref", "HEAD", revision)
  git(dir, "read-tree", revision)
  const script = join(dir, ".agents/skills/visaris-release/scripts", basename(planner.source))
  mkdirSync(dirname(script), { recursive: true })
  copyFileSync(planner.source, script)
  mkdirSync(join(dir, "scripts/deployment"), { recursive: true })
  copyFileSync(ops.location("environments", "resource").source, join(dir, "scripts/envs.conf"))
  const probe = join(dir, "probe")
  const marker = join(dir, "invoked")
  const sentinel = '#!/bin/sh\n: > "$CALLED"\nexit 99\n'
  writeFileSync(probe, sentinel, { mode: 0o700 })
  const available: string[] = []
  for (const line of git(dir, "ls-files", "--stage", "--", "scripts/deployment").split("\n")) {
    const command = line.match(/^100755 .*\t(scripts\/deployment\/[^/]+)$/)?.[1]
    if (command) {
      available.push(basename(command))
      writeFileSync(join(dir, command), sentinel, { mode: 0o700 })
    }
  }
  const result = spawnSync("bash", [script, planner.symbol, input.environment,
    input.current ? revision : "0".repeat(revision.length), input.surface, "--endpoint", input.endpoint,
    "--probe", probe, "--verifier", probe], {
    cwd: dir, encoding: "utf8", env: { PATH: process.env.PATH, HOME: dir, CALLED: marker },
  })
  if (result.error) throw result.error
  return { available, accepted: result.status === 0, ran: existsSync(marker),
    commands: Array.from(result.stdout.matchAll(/scripts\/deployment\/([\w.-]+)/g), match => match[1]!) }
}))
