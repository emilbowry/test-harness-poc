import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, readdirSync, symlinkSync } from "node:fs"
import { join } from "node:path"
import { defineAdapter } from "../../adapter.mts"
import { localState } from "../../contracts/tooling.mts"
import { Blocked, required } from "../../interfaces.mts"
import { git, temporary } from "./scratch.mts"

export default defineAdapter(localState, (input, load) => temporary(dir => {
  const { source, symbol } = load().location("state", "command")
  const sandbox = join(dir, "source")
  mkdirSync(sandbox)
  git(sandbox, "init", "-q")
  const roots = input.placement === "external"
    ? git(required("TEST_REPO"), "worktree", "list", "--porcelain").split("\n\n")
      .filter(entry => entry.includes("\nHEAD ") && !entry.includes("\nprunable"))
      .map(entry => entry.split("\n")[0]!.slice("worktree ".length))
      .filter(root => existsSync(join(root, ".git")) && !existsSync(join(root, ".envrc.local")) &&
        !existsSync(join(root, ".local"))).slice(0, 2)
    : [sandbox]
  if (input.placement === "external" && roots.length !== 2) throw new Blocked("Two clean checkout environments required")
  const alias = join(dir, "link")
  symlinkSync(sandbox, alias)
  const base = input.placement === "inside" ? sandbox : input.placement === "linked" ? alias : dir
  const home = join(base, input.nested ? "private/cache" : "cache")
  const states = []
  for (const root of roots) {
    const proc = spawnSync("bash", ["-c",
      'source "$1" && "$2" "$3" && printf "\\n%s\\n%s\\n" "$PROJECT_LOCAL_HOME" "$VISARIS_CHECKOUT_HOME"',
      "probe", source, symbol, root], { cwd: dir, env: { PATH: process.env.PATH, HOME: dir, PROJECT_LOCAL_HOME: home },
      encoding: "utf8" })
    if (proc.error) throw proc.error
    if (proc.status !== 0) break
    const [checkout, cache] = proc.stdout.trim().split("\n").reverse()
    if (!checkout || !cache) break
    states.push({ cache, checkout, created: existsSync(checkout) })
  }
  return { accepted: states.length === roots.length, states,
    createdInside: readdirSync(sandbox).some(path => path !== ".git") }
}))
