import { existsSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { Blocked, required } from "./interfaces.mts"

// A missing deployment can never be satisfied by a developer's ambient login.
// Pass only the toolchain, the tested revision and local run state to adapters.
export function observerEnvironment(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {}
  const allowed = [
    "PATH", "TMPDIR", "NODE_PATH", "PROJECT_LOCAL_HOME", "MIGRATION_XCODE",
    "MIGRATION_GO_PROXY", "MIGRATION_KOTLIN_HOME", "GOCACHE", "GOPATH", "GOROOT", "GOMODCACHE", "PLAYWRIGHT_BROWSERS_PATH",
    "MIGRATION_CAPTURE_CASE", "MIGRATION_WEB_HEADED", "TEST_SCOPE", "TEST_REQUIREMENT", "TEST_TARGET",
    "TEST_BINDING", "TEST_ADAPTER", "TEST_REVISION", "TEST_REPO", "TEST_SPEC", "TEST_ACCESS",
  ]
  for (const name of allowed) if (process.env[name]) env[name] = process.env[name]
  if (!env.MIGRATION_XCODE) {
    const beta = join(homedir(), "Applications/Xcode-beta.app/Contents/Developer")
    if (existsSync(beta) && !existsSync("/Applications/Xcode.app/Contents/Developer")) env.MIGRATION_XCODE = beta
  }
  const state = required("PROJECT_LOCAL_HOME")
  return { ...env, HOME: state, XDG_CACHE_HOME: join(state, "cache"), GIT_ALLOW_PROTOCOL: "file",
    GIT_TERMINAL_PROMPT: "0", AWS_EC2_METADATA_DISABLED: "true", AWS_CONFIG_FILE: "/dev/null",
    AWS_SHARED_CREDENTIALS_FILE: "/dev/null", PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: "1" }
}

export function offlineObserver(entry: string, output: string): [string, string[]] {
  if (process.env.TEST_ACCESS !== "offline") throw new Blocked("The offline execution boundary is required")
  const args = ["--permission", "--allow-fs-read=*", "--allow-fs-write=*", "--allow-child-process",
    "--allow-worker", "--allow-addons", entry, output]
  const localCache = process.env.TEST_ADAPTER?.endsWith("/settlement/administer.mts")
  if (process.platform !== "darwin") {
    if (localCache) throw new Blocked("The private cache needs an OS network sandbox")
    return [process.execPath, args]
  }
  // Include Chromium, native children and the local Pulumi monitor. Keep
  // Unix sockets and the loopback interface usable by isolated fixtures.
  if (!existsSync("/usr/bin/sandbox-exec")) throw new Blocked("macOS network sandbox unavailable")
  // Node counts a private Unix socket as network access. Only this adapter
  // needs it. The parent sandbox denies outbound IP in every child.
  if (localCache) args.unshift("--allow-net")
  const loopback = process.env.TEST_SCOPE === "Infra" ? '(allow network-outbound (remote tcp "localhost:*"))' : ""
  const policy = '(version 1)(allow default)(deny network-outbound (remote ip "*:*"))' + loopback
  return ["/usr/bin/sandbox-exec", ["-p", policy, process.execPath, ...args]]
}
