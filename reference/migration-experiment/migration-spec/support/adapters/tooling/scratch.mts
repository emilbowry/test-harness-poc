import { execFileSync } from "node:child_process"
import { mkdtempSync, realpathSync, rmSync } from "node:fs"
import { join } from "node:path"
import { required } from "../../interfaces.mts"

export const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8" }).trim()
export function temporary<T>(run: (dir: string) => T) {
  const dir = realpathSync(mkdtempSync(join(required("PROJECT_LOCAL_HOME"), "tools-")))
  try { return run(dir) } finally { rmSync(dir, { recursive: true, force: true }) }
}
